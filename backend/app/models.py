import time
import uuid
from sqlalchemy import String, Text, Integer, Boolean, ForeignKey, UniqueConstraint, JSON
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

def new_id():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = 'users'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(60))
    password_hash: Mapped[str] = mapped_column(Text)
    preferred_language: Mapped[str] = mapped_column(String(5), default='en')
    created_at: Mapped[int] = mapped_column(Integer, default=lambda: int(time.time()))

class Session(Base):
    __tablename__ = 'sessions'
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), index=True)
    expires_at: Mapped[int] = mapped_column(Integer, index=True)

class Workspace(Base):
    __tablename__ = 'workspaces'
    user_id: Mapped[str] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    payload: Mapped[str] = mapped_column(Text)
    version: Mapped[int] = mapped_column(Integer, default=1)

class Conference(Base):
    __tablename__ = 'conferences'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    owner_id: Mapped[str] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), index=True)
    title: Mapped[str] = mapped_column(String(100))
    committee: Mapped[str] = mapped_column(String(100))
    agenda: Mapped[str] = mapped_column(String(250))
    mode: Mapped[str] = mapped_column(String(12))
    country: Mapped[str] = mapped_column(String(3))
    phase: Mapped[str] = mapped_column(String(30), default='Opening')
    join_code: Mapped[str] = mapped_column(String(24), unique=True, index=True)
    status: Mapped[str] = mapped_column(String(12), default='active')
    sample: Mapped[bool] = mapped_column(Boolean, default=False)

class Membership(Base):
    __tablename__ = 'memberships'
    __table_args__ = (UniqueConstraint('conference_id', 'user_id'),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    conference_id: Mapped[str] = mapped_column(ForeignKey('conferences.id', ondelete='CASCADE'), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), index=True)
    role: Mapped[str] = mapped_column(String(12), default='delegate')

class DelegateProfile(Base):
    __tablename__ = "delegate_profiles"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    conference_id: Mapped[str] = mapped_column(ForeignKey("conferences.id", ondelete="CASCADE"), primary_key=True)
    behavior: Mapped[dict] = mapped_column(JSON)

class DelegateTurn(Base):
    __tablename__ = "delegate_turns"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    conference_id: Mapped[str] = mapped_column(ForeignKey("conferences.id", ondelete="CASCADE"))
    created_at: Mapped[int] = mapped_column(Integer, default=lambda: int(time.time()))
    context: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict] = mapped_column(JSON)
    review: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class AmendmentBallot(Base):
    __tablename__ = "amendment_ballots"
    conference_id: Mapped[str] = mapped_column(
        ForeignKey("conferences.id", ondelete="CASCADE"), primary_key=True
    )
    version: Mapped[int] = mapped_column(Integer, default=1)
    motion: Mapped[dict] = mapped_column(JSON)
    accepted: Mapped[dict | None] = mapped_column(JSON, nullable=True)
