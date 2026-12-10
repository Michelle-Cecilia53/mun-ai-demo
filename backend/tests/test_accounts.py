import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, update
from sqlalchemy.orm import Session as DBSession
from alembic.config import Config
from alembic import command
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.main import create_app
from app.config import Settings
from app.models import User, Session, Conference
from app.security import token_hash, verify_password

ORIGIN='http://127.0.0.1:3000'
PASSWORD='DiplomacyStrong42!'
@pytest.fixture
def app(tmp_path):
    url=f'sqlite:///{tmp_path / "test.db"}'
    config=Config(str(Path(__file__).resolve().parents[1]/'alembic.ini'))
    config.set_main_option('sqlalchemy.url',url)
    command.upgrade(config,'head')
    instance=create_app(Settings(database_url=url,testing=True))
    yield instance
    instance.state.engine.dispose()

@pytest.fixture
def client(app):
    with TestClient(app,headers={'Origin':ORIGIN}) as c: yield c

def register(c,email='delegate@example.test',language='en'):
    return c.post('/api/v1/auth/register',json={'email':email,'display_name':'Test Delegate','password':PASSWORD,'preferred_language':language})

def create(c,mode='practice'):
    return c.post('/api/v1/conferences',json={'title':'Private Climate Forum','committee':'General Assembly','agenda':'Climate adaptation','mode':mode,'country':'FRA'}).json()

def test_register_persistent_hash_and_cookie(client,app):
    r=register(client)
    assert r.status_code==201
    assert set(r.json())=={'id','email','display_name','preferred_language','created_at'}
    cookie=r.headers['set-cookie']
    assert 'HttpOnly' in cookie and 'SameSite=lax' in cookie and 'Max-Age=' in cookie
    with DBSession(app.state.engine) as s:
        user=s.scalar(select(User))
        assert user.password_hash!=PASSWORD and verify_password(PASSWORD,user.password_hash)
        session=s.scalar(select(Session))
        assert session.token_hash==token_hash(client.cookies.get('mun_session'))
    # New HTTP client, same database and cookie: no frontend flag involved.
    with TestClient(app,cookies=dict(client.cookies)) as other:
        assert other.get('/api/v1/auth/me').json()['id']==r.json()['id']

def test_duplicate_case_insensitive(client):
    assert register(client).status_code==201
    assert register(client,'DELEGATE@example.test').status_code==409

@pytest.mark.parametrize('field,value',[('email','bad'),('password','short'),('password','alllowercase1234'),('password','Password1234'),('display_name','  '),('preferred_language','xx')])
def test_validation_no_secret_echo(client,field,value):
    data={'email':'valid@example.test','password':PASSWORD,'display_name':'Delegate'}
    data[field]=value
    r=client.post('/api/v1/auth/register',json=data)
    assert r.status_code==422
    assert PASSWORD not in r.text and 'input' not in r.text and 'password_hash' not in r.text

def test_login_logout_rotation_and_invalid_credentials(client,app):
    register(client)
    old=client.cookies.get('mun_session')
    assert client.post('/api/v1/auth/login',json={'email':'delegate@example.test','password':'incorrect'}).status_code==401
    assert client.post('/api/v1/auth/login',json={'email':'DELEGATE@example.test','password':PASSWORD}).status_code==200
    assert old!=client.cookies.get('mun_session')
    with TestClient(app,cookies={'mun_session':old}) as previous:
        assert previous.get('/api/v1/auth/me').status_code==401
    current=client.cookies.get('mun_session')
    assert client.post('/api/v1/auth/logout',json={}).status_code==200
    assert client.get('/api/v1/auth/me').status_code==401
    with TestClient(app,cookies={'mun_session':current}) as previous:
        assert previous.get('/api/v1/auth/me').status_code==401

def test_expiry(client,app):
    register(client)
    with DBSession(app.state.engine) as s:
        s.execute(update(Session).values(expires_at=1));s.commit()
    assert client.get('/api/v1/workspace').status_code==401

def test_origin_json_and_unauthenticated(client):
    assert client.get('/api/v1/conferences').status_code==401
    assert client.put('/api/v1/workspace',json={'state':{},'version':0}).status_code==401
    assert client.post('/api/v1/auth/register',json={},headers={'Origin':'https://evil.test'}).status_code==403
    assert client.post('/api/v1/auth/logout',content='{}',headers={'Content-Type':'text/plain'}).status_code==415

def test_profile_language_follows_login(client):
    user=register(client,language='zh-CN').json()
    r=client.patch('/api/v1/auth/me',json={'display_name':'新代表','preferred_language':'en'})
    assert r.json()['display_name']=='新代表' and r.json()['id']==user['id']
    client.post('/api/v1/auth/logout',json={})
    assert client.post('/api/v1/auth/login',json={'email':'delegate@example.test','password':PASSWORD}).json()['preferred_language']=='en'

def test_private_workspace_conflict_and_user_isolation(client,app):
    register(client);conference=create(client)
    state={'conferences':[conference],'paper':'My private paper'}
    assert client.put('/api/v1/workspace',json={'state':state,'version':0}).status_code==200
    assert client.put('/api/v1/workspace',json={'state':state,'version':0}).status_code==409
    assert client.get('/api/v1/workspace').json()['state']['paper']=='My private paper'
    with TestClient(app,headers={'Origin':ORIGIN}) as other:
        register(other,'other@example.test')
        assert other.get('/api/v1/conferences').json()==[]
        assert other.get(f'/api/v1/conferences/{conference["id"]}').status_code==404
        assert other.get('/api/v1/workspace').json()['state'] is None
        assert other.put('/api/v1/workspace',json={'state':state,'version':0}).status_code==403

def test_invitation_roles_and_phase_authority(client,app):
    owner=register(client).json();conference=create(client);cid=conference['id']
    assert conference['role']=='organizer' and conference['ownerId']==owner['id']
    with TestClient(app,headers={'Origin':ORIGIN}) as other:
        delegate=register(other,'other@example.test').json()
        assert other.post('/api/v1/conferences/join',json={'code':'BADCODE1234'}).status_code==404
        joined=other.post('/api/v1/conferences/join',json={'code':conference['joinCode'].lower()}).json()
        assert joined['id']==cid and joined['role']=='delegate' and 'joinCode' not in joined
        assert other.post('/api/v1/conferences/join',json={'code':conference['joinCode']}).status_code==200
        assert other.patch(f'/api/v1/conferences/{cid}/phase',json={'phase':'Moderated debate'}).status_code==403
        assert other.patch(f'/api/v1/conferences/{cid}/configuration',json={'mode':'human','country':'KEN'}).status_code==403
        assert other.get(f'/api/v1/conferences/{cid}/members').status_code==403
        assert client.patch(f'/api/v1/conferences/{cid}/members',json={'user_id':delegate['id'],'role':'chair'}).status_code==200
        assert other.patch(f'/api/v1/conferences/{cid}/phase',json={'phase':'Voting'}).status_code==409
        advanced=other.patch(f'/api/v1/conferences/{cid}/phase',json={'phase':'Moderated debate'})
        assert advanced.status_code==200
        assert advanced.json()['status']=='active'
        assert other.get(f'/api/v1/conferences/{cid}/members').status_code==200
        assert other.patch(f'/api/v1/conferences/{cid}/members',json={'user_id':owner['id'],'role':'delegate'}).status_code==403
        assert client.patch(f'/api/v1/conferences/{cid}/members',json={'user_id':owner['id'],'role':'delegate'}).status_code==400
        assert client.patch(f'/api/v1/conferences/{cid}/members',json={'user_id':delegate['id'],'role':'researcher'}).status_code==200
        assert other.patch(f'/api/v1/conferences/{cid}/phase',json={'phase':'Caucus'}).status_code==403
    r=client.patch(f'/api/v1/conferences/{cid}/configuration',json={'mode':'human','country':'KEN'})
    assert r.json()['country']=='KEN'

def test_email_reset_honest(client):
    assert client.post('/api/v1/auth/password-reset',json={}).json()['code']=='email_not_configured'
    assert client.get('/api/v1/health').json()['email_delivery'] is False

def test_malformed_workspace_is_validation_error(client):
    register(client)
    for state in [{'conferences':None},{'conferences':[None]},{'conferences':[{'id':2}]},{'sessions':[]},{'sessions':{'some-id':'bad'}}]:
        assert client.put('/api/v1/workspace',json={'state':state,'version':0}).status_code==422
    invalid={'conferences':[{'id':x} for x in ['climate-01','digital-02','health-03']]}
    assert client.post('/api/v1/workspace/bootstrap',json={'state':invalid,'version':0}).status_code==422

def test_missing_migration_database_unavailable(tmp_path):
    unconfigured=create_app(Settings(database_url=f'sqlite:///{tmp_path / "empty.db"}',testing=True))
    with TestClient(unconfigured) as c:
        r=c.get('/api/v1/health')
        assert r.status_code==503 and r.json()['code']=='database_unavailable'
    unconfigured.state.engine.dispose()

def test_migration_reversible(tmp_path):
    from sqlalchemy import inspect, create_engine
    url=f'sqlite:///{tmp_path / "migration.db"}'
    config=Config(str(Path(__file__).resolve().parents[1]/'alembic.ini'));config.set_main_option('sqlalchemy.url',url)
    command.upgrade(config,'head')
    engine=create_engine(url)
    assert set(inspect(engine).get_table_names())>={'users','sessions','workspaces','conferences','memberships'}
    command.downgrade(config,'base')
    assert 'users' not in inspect(engine).get_table_names()
    command.upgrade(config,'head')
    assert 'users' in inspect(engine).get_table_names()
    engine.dispose()

def test_sample_bootstrap_remaps_ids_and_initializes_once(client):
    user=register(client).json()
    seeds=[{'id':cid,'title':'Sample climate session','committee':'General Assembly','agenda':'Adaptation','mode':'practice','country':'FRA'} for cid in ['climate-01','digital-02','health-03']]
    state={'conferences':seeds,'activeConferenceId':'climate-01','sessions':{'digital-02':{'messages':[]}},'paper':'Private starting paper'}
    r=client.post('/api/v1/workspace/bootstrap',json={'state':state,'version':0})
    assert r.status_code==200
    result=r.json();ids={c['id'] for c in result['conferences']}
    assert len(ids)==3 and not ids.intersection({'climate-01','digital-02','health-03'})
    assert result['state']['activeConferenceId'] in ids
    assert set(result['state']['sessions']).issubset(ids)
    assert all(c['ownerId']==user['id'] and c['role']=='organizer' for c in result['conferences'])
    assert client.post('/api/v1/workspace/bootstrap',json={'state':state,'version':0}).status_code==409
    assert len(client.get('/api/v1/conferences').json())==3

def test_rate_limiter_enforces_bound():
    from app.security import RateLimiter
    limiter=RateLimiter()
    assert all(limiter.allow('address',limit=2) for _ in range(2))
    assert not limiter.allow('address',limit=2)
    assert limiter.allow('another-address',limit=2)


def test_human_amendment_excludes_proposer_and_reopens_for_every_member(client, app):
    register(client, "proposer@example.test")
    conference = create(client, mode="human")
    path = f'/api/v1/conferences/{conference["id"]}/amendments'
    assert client.post(path, json={"text": "Add a joint flood alert protocol."}).status_code == 409
    with (
        TestClient(app, headers={"Origin": ORIGIN}) as voter1,
        TestClient(app, headers={"Origin": ORIGIN}) as voter2,
        TestClient(app, headers={"Origin": ORIGIN}) as late,
    ):
        for i, voter in enumerate((voter1, voter2)):
            register(voter, f"voter{i}@example.test")
            assert voter.post("/api/v1/conferences/join", json={"code": conference["joinCode"]}).status_code == 200
        response = client.post(path, json={"text": "Add a joint flood alert protocol."})
        assert response.status_code == 200
        motion = response.json()["motion"]
        assert motion["eligible"] == 2 and motion["is_proposer"] and not motion["can_vote"]
        vote_path = f'{path}/{motion["id"]}/vote'
        assert client.post(vote_path, json={"approve": True}).status_code == 403
        assert voter1.get(path).json()["motion"]["can_vote"]
        assert voter1.post(vote_path, json={"approve": True}).json()["motion"]["status"] == "pending"
        assert voter1.post(vote_path, json={"approve": False}).json()["motion"]["in_favor"] == 1
        register(late, "late@example.test")
        assert late.get(path).status_code == 404
        late.post("/api/v1/conferences/join", json={"code": conference["joinCode"]})
        assert not late.get(path).json()["motion"]["can_vote"]
        assert voter2.post(vote_path, json={"approve": True}).json()["motion"]["status"] == "accepted"
        for delegate in (client, voter1, voter2):
            result = delegate.get(path).json()
            assert result["accepted"]["id"] == motion["id"]
            assert delegate.get(f'/api/v1/conferences/{conference["id"]}').json()["phase"] == "Caucus"
