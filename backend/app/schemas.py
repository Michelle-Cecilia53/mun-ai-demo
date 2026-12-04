import re
from typing import Literal, Any
from pydantic import BaseModel, Field, field_validator, ConfigDict

Locale=Literal['en','zh-CN','fr','es','ar','ru','ja','ko']
Role=Literal['organizer','chair','delegate','researcher']

class StrictModel(BaseModel):
    model_config=ConfigDict(extra='forbid')

class Register(StrictModel):
    email: str = Field(max_length=254)
    display_name: str = Field(min_length=2,max_length=60)
    password: str = Field(min_length=12,max_length=128)
    preferred_language: Locale = 'en'

    @field_validator('email')
    @classmethod
    def valid_email(cls,value):
        value=value.strip().casefold()
        if not re.fullmatch(r"[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+",value):
            raise ValueError('invalid_email')
        return value

    @field_validator('display_name')
    @classmethod
    def clean_name(cls,value):
        value=value.strip()
        if len(value)<2: raise ValueError('invalid_name')
        return value

    @field_validator('password')
    @classmethod
    def strong_password(cls,value):
        if not re.search('[a-z]',value) or not re.search('[A-Z]',value) or not re.search('[0-9]',value):
            raise ValueError('weak_password')
        if value.casefold() in {'password123456','password1234','qwerty123456a','changeme12345'}:
            raise ValueError('weak_password')
        return value

class Login(StrictModel):
    email:str=Field(min_length=3,max_length=254)
    password:str=Field(min_length=1,max_length=128)

class ProfileUpdate(StrictModel):
    display_name:str=Field(min_length=2,max_length=60)
    preferred_language:Locale

    @field_validator('display_name')
    @classmethod
    def clean_name(cls,value): return Register.clean_name(value)

class ConferenceCreate(StrictModel):
    title:str=Field(min_length=5,max_length=100)
    committee:str=Field(min_length=1,max_length=100)
    agenda:str=Field(min_length=1,max_length=250)
    mode:Literal['human','practice','research']
    country:Literal['FRA','BRA','KEN','CHN','USA','IND']

class Join(StrictModel):
    code:str=Field(min_length=8,max_length=24)

class ConferenceConfig(StrictModel):
    mode:Literal['human','practice','research']
    country:Literal['FRA','BRA','KEN','CHN','USA','IND']

class RoleUpdate(StrictModel):
    user_id:str
    role:Role

class PhaseUpdate(StrictModel):
    phase:Literal['Opening','Moderated debate','Caucus','Drafting','Voting','Closed']

class WorkspaceWrite(StrictModel):
    state:dict[str,Any]
    version:int=Field(ge=0)

    @field_validator('state')
    @classmethod
    def valid_references(cls,value):
        conferences=value.get('conferences',[])
        sessions=value.get('sessions',{})
        if not isinstance(conferences,list) or any(not isinstance(c,dict) or not isinstance(c.get('id'),str) for c in conferences):
            raise ValueError('invalid_workspace')
        if not isinstance(sessions,dict) or any(not isinstance(v,dict) for v in sessions.values()):
            raise ValueError('invalid_workspace')
        if 'activeConferenceId' in value and not isinstance(value['activeConferenceId'],str):
            raise ValueError('invalid_workspace')
        return value
