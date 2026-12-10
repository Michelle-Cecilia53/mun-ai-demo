import json
import secrets
import time
from fastapi import FastAPI, Depends, Request, Response, HTTPException
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from sqlalchemy import select, delete, update
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session as DBSession, sessionmaker
from .config import Settings
from .amendment_routes import routes as amendment_routes
from .delegate_routes import routes as delegate_routes
from .database import make_engine
from .models import User, Session, Workspace, Conference, Membership
from .schemas import Register, Login, ProfileUpdate, ConferenceCreate, ConferenceConfig, Join, RoleUpdate, PhaseUpdate, WorkspaceWrite
from .security import hash_password, verify_password, token_hash, RateLimiter

PHASES=['Opening','Moderated debate','Caucus','Drafting','Voting','Closed']
DUMMY_PASSWORD_HASH=hash_password('TimingOnlyPassword123!')

def create_app(settings: Settings | None=None):
    settings=settings or Settings()
    app=FastAPI(title='MUN.AI Accounts & Private Workspaces',version='1.0.0')
    app.state.settings=settings
    app.state.engine=make_engine(settings.database_url)
    factory=sessionmaker(bind=app.state.engine,expire_on_commit=False)
    limiter=RateLimiter()

    def db():
        with factory() as session:
            yield session

    def current_user(request:Request,session:DBSession=Depends(db)):
        token=request.cookies.get(settings.cookie_name,'')
        row=session.get(Session,token_hash(token)) if token else None
        if row is None or row.expires_at<=int(time.time()):
            raise HTTPException(401,'session_expired')
        user=session.get(User,row.user_id)
        if not user: raise HTTPException(401,'session_expired')
        return user

    def public_user(user:User):
        return {'id':user.id,'email':user.email,'display_name':user.display_name,'preferred_language':user.preferred_language,'created_at':user.created_at}

    def set_session(response:Response,user:User,session:DBSession):
        token=secrets.token_urlsafe(32)
        session.add(Session(token_hash=token_hash(token),user_id=user.id,expires_at=int(time.time())+settings.session_hours*3600))
        session.execute(delete(Session).where(Session.expires_at<int(time.time())))
        response.set_cookie(settings.cookie_name,token,max_age=settings.session_hours*3600,httponly=True,secure=settings.secure_cookie,samesite='lax',path='/')

    def member(session:DBSession,user:User,cid:str,roles=None):
        conference=session.get(Conference,cid)
        membership=session.scalar(select(Membership).where(Membership.conference_id==cid,Membership.user_id==user.id))
        if not conference or not membership: raise HTTPException(404,'conference_not_found')
        if roles and membership.role not in roles: raise HTTPException(403,'permission_denied')
        return conference,membership

    def conference_json(c:Conference,m:Membership):
        result={k:getattr(c,k) for k in ('id','title','committee','agenda','mode','country','phase','status')}
        result.update(ownerId=c.owner_id,role=m.role,sample=c.sample)
        if m.role in {'organizer','chair'}: result['joinCode']=c.join_code
        return result

    def list_conferences(session:DBSession,user:User):
        return [conference_json(c,m) for c,m in session.execute(select(Conference,Membership).join(Membership,Membership.conference_id==Conference.id).where(Membership.user_id==user.id)).all()]

    @app.middleware('http')
    async def safeguards(request:Request,call_next):
        if request.method in {'POST','PUT','PATCH','DELETE'}:
            if request.headers.get('origin') not in settings.origins:
                return JSONResponse({'code':'invalid_origin'},status_code=403)
            if request.headers.get('content-type','').split(';')[0]!='application/json':
                return JSONResponse({'code':'json_required'},status_code=415)
            try: length=int(request.headers.get('content-length','0') or 0)
            except ValueError: return JSONResponse({'code':'validation_failed'},status_code=400)
            if length>2_000_000 or len(await request.body())>2_000_000:
                return JSONResponse({'code':'payload_too_large'},status_code=413)
            if request.url.path in {'/api/v1/auth/register','/api/v1/auth/login'} and not settings.testing:
                if not limiter.allow(request.client.host if request.client else 'local'):
                    return JSONResponse({'code':'rate_limited'},status_code=429,headers={'Retry-After':'60'})
        response=await call_next(request)
        response.headers['Cache-Control']='no-store'
        response.headers['X-Content-Type-Options']='nosniff'
        return response

    @app.exception_handler(HTTPException)
    async def http_error(_,exc): return JSONResponse({'code':exc.detail},status_code=exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_,exc):
        # Do not echo input values: validation inputs can contain passwords.
        return JSONResponse({'code':'validation_failed','fields':[{'field':'.'.join(str(x) for x in e['loc'][1:]),'type':e['type']} for e in exc.errors()]},status_code=422)

    @app.exception_handler(OperationalError)
    async def database_unavailable(_,exc): return JSONResponse({'code':'database_unavailable'},status_code=503)

    @app.get('/api/v1/health')
    def health(session:DBSession=Depends(db)):
        session.execute(select(User.id).limit(1))
        return {'status':'ok','email_delivery':False}

    @app.post('/api/v1/auth/register',status_code=201)
    def register(data:Register,response:Response,session:DBSession=Depends(db)):
        if session.scalar(select(User).where(User.email==data.email)): raise HTTPException(409,'email_exists')
        user=User(email=data.email,display_name=data.display_name,password_hash=hash_password(data.password),preferred_language=data.preferred_language)
        session.add(user)
        try:
            session.flush()
            set_session(response,user,session)
            session.commit()
        except IntegrityError:
            session.rollback()
            raise HTTPException(409,'email_exists')
        return public_user(user)

    @app.post('/api/v1/auth/login')
    def login(data:Login,request:Request,response:Response,session:DBSession=Depends(db)):
        user=session.scalar(select(User).where(User.email==data.email.strip().casefold()))
        valid=verify_password(data.password,user.password_hash if user else DUMMY_PASSWORD_HASH)
        if not user or not valid: raise HTTPException(401,'invalid_credentials')
        old=request.cookies.get(settings.cookie_name)
        if old: session.execute(delete(Session).where(Session.token_hash==token_hash(old)))
        set_session(response,user,session)
        session.commit()
        return public_user(user)

    @app.get('/api/v1/auth/me')
    def me(user:User=Depends(current_user)): return public_user(user)

    @app.patch('/api/v1/auth/me')
    def profile(data:ProfileUpdate,user:User=Depends(current_user),session:DBSession=Depends(db)):
        user.display_name=data.display_name
        user.preferred_language=data.preferred_language
        session.add(user)
        session.commit()
        return public_user(user)

    @app.post('/api/v1/auth/logout')
    def logout(request:Request,response:Response,session:DBSession=Depends(db)):
        token=request.cookies.get(settings.cookie_name)
        if token: session.execute(delete(Session).where(Session.token_hash==token_hash(token)))
        session.commit()
        response.delete_cookie(settings.cookie_name,path='/',httponly=True,secure=settings.secure_cookie,samesite='lax')
        return {'ok':True}

    @app.post('/api/v1/auth/password-reset')
    def password_reset(): raise HTTPException(503,'email_not_configured')

    @app.get('/api/v1/conferences')
    def conferences(user:User=Depends(current_user),session:DBSession=Depends(db)): return list_conferences(session,user)

    @app.post('/api/v1/conferences',status_code=201)
    def create_conference(data:ConferenceCreate,user:User=Depends(current_user),session:DBSession=Depends(db)):
        c=Conference(**data.model_dump(),owner_id=user.id,join_code=secrets.token_hex(6).upper())
        session.add(c);session.flush()
        m=Membership(conference_id=c.id,user_id=user.id,role='organizer');session.add(m);session.commit()
        return conference_json(c,m)

    @app.post('/api/v1/conferences/join')
    def join(data:Join,user:User=Depends(current_user),session:DBSession=Depends(db)):
        c=session.scalar(select(Conference).where(Conference.join_code==data.code.strip().upper()))
        if not c: raise HTTPException(404,'invitation_not_found')
        m=session.scalar(select(Membership).where(Membership.conference_id==c.id,Membership.user_id==user.id))
        if not m:
            m=Membership(conference_id=c.id,user_id=user.id,role='researcher' if c.mode=='research' else 'delegate')
            session.add(m)
            try: session.commit()
            except IntegrityError:
                session.rollback()
                m=session.scalar(select(Membership).where(Membership.conference_id==c.id,Membership.user_id==user.id))
        return conference_json(c,m)

    @app.get('/api/v1/conferences/{cid}')
    def detail(cid:str,user:User=Depends(current_user),session:DBSession=Depends(db)):
        c,m=member(session,user,cid)
        return conference_json(c,m)

    @app.get('/api/v1/conferences/{cid}/members')
    def members(cid:str,user:User=Depends(current_user),session:DBSession=Depends(db)):
        member(session,user,cid,{'organizer','chair'})
        return [{'user_id':m.user_id,'display_name':u.display_name,'role':m.role} for m,u in session.execute(select(Membership,User).join(User,User.id==Membership.user_id).where(Membership.conference_id==cid)).all()]

    @app.patch('/api/v1/conferences/{cid}/configuration')
    def configure(cid:str,data:ConferenceConfig,user:User=Depends(current_user),session:DBSession=Depends(db)):
        c,m=member(session,user,cid,{'organizer','chair'})
        c.mode=data.mode
        c.country=data.country
        session.commit()
        return conference_json(c,m)

    @app.patch('/api/v1/conferences/{cid}/members')
    def assign_role(cid:str,data:RoleUpdate,user:User=Depends(current_user),session:DBSession=Depends(db)):
        c,_=member(session,user,cid,{'organizer'})
        m=session.scalar(select(Membership).where(Membership.conference_id==cid,Membership.user_id==data.user_id))
        if not m: raise HTTPException(404,'member_not_found')
        if data.user_id==c.owner_id or data.role=='organizer': raise HTTPException(400,'owner_role_fixed')
        m.role=data.role;session.commit()
        return {'ok':True}

    @app.patch('/api/v1/conferences/{cid}/phase')
    def change_phase(cid:str,data:PhaseUpdate,user:User=Depends(current_user),session:DBSession=Depends(db)):
        c,m=member(session,user,cid,{'organizer','chair'})
        if PHASES.index(data.phase)!=PHASES.index(c.phase)+1: raise HTTPException(409,'invalid_phase_transition')
        old=c.phase
        result=session.execute(update(Conference).where(Conference.id==cid,Conference.phase==old).values(phase=data.phase,status='completed' if data.phase=='Closed' else 'active'))
        if result.rowcount!=1: raise HTTPException(409,'revision_conflict')
        session.commit();session.refresh(c)
        return conference_json(c,m)

    @app.get('/api/v1/workspace')
    def read_workspace(user:User=Depends(current_user),session:DBSession=Depends(db)):
        workspace=session.get(Workspace,user.id)
        return {'state':json.loads(workspace.payload) if workspace else None,'version':workspace.version if workspace else 0,'conferences':list_conferences(session,user)}

    @app.post('/api/v1/workspace/bootstrap')
    def bootstrap(data:WorkspaceWrite,user:User=Depends(current_user),session:DBSession=Depends(db)):
        if session.get(Workspace,user.id): raise HTTPException(409,'already_initialized')
        state=data.state
        seeds=state.get('conferences',[])
        if not isinstance(seeds,list) or len(seeds)!=3 or any(not isinstance(c,dict) for c in seeds) or {c.get('id') for c in seeds}!={'climate-01','digital-02','health-03'}: raise HTTPException(422,'invalid_workspace')
        try:
            configurations=[ConferenceCreate.model_validate({k:item[k] for k in ('title','committee','agenda','mode','country')}) for item in seeds]
        except (ValidationError,KeyError): raise HTTPException(422,'invalid_workspace')
        if not isinstance(state.get('sessions',{}),dict): raise HTTPException(422,'invalid_workspace')
        mapping={}
        for item,config in zip(seeds,configurations):
            c=Conference(**config.model_dump(),owner_id=user.id,join_code=secrets.token_hex(6).upper(),phase='Moderated debate' if item['id']=='climate-01' else 'Opening',sample=True,status='active' if item['id']=='climate-01' else 'upcoming')
            session.add(c);session.flush();session.add(Membership(conference_id=c.id,user_id=user.id,role='organizer'));mapping[item['id']]=c.id
        session.flush()
        state['activeConferenceId']=mapping.get(state.get('activeConferenceId'),'')
        state['sessions']={mapping[k]:v for k,v in state.get('sessions',{}).items() if k in mapping}
        state['conferences']=list_conferences(session,user)
        session.add(Workspace(user_id=user.id,payload=json.dumps(state,ensure_ascii=False),version=1))
        session.commit()
        return {'state':state,'version':1,'conferences':state['conferences']}

    @app.put('/api/v1/workspace')
    def save_workspace(data:WorkspaceWrite,user:User=Depends(current_user),session:DBSession=Depends(db)):
        encoded=json.dumps(data.state,ensure_ascii=False)
        if len(encoded.encode())>1_500_000: raise HTTPException(413,'payload_too_large')
        authorized={c['id'] for c in list_conferences(session,user)}
        references={c.get('id') for c in data.state.get('conferences',[]) if isinstance(c,dict)}
        references.update(data.state.get('sessions',{}))
        if data.state.get('activeConferenceId'): references.add(data.state['activeConferenceId'])
        if not references.issubset(authorized): raise HTTPException(403,'permission_denied')
        workspace=session.get(Workspace,user.id)
        if workspace:
            result=session.execute(update(Workspace).where(Workspace.user_id==user.id,Workspace.version==data.version).values(payload=encoded,version=data.version+1))
            if result.rowcount!=1: raise HTTPException(409,'revision_conflict')
        else:
            if data.version!=0: raise HTTPException(409,'revision_conflict')
            session.add(Workspace(user_id=user.id,payload=encoded,version=1))
        try:session.commit()
        except IntegrityError:
            session.rollback();raise HTTPException(409,'revision_conflict')
        return {'version':data.version+1}

    app.include_router(delegate_routes(db, current_user, member))
    app.include_router(amendment_routes(db, current_user, member))
    return app

app=create_app()
