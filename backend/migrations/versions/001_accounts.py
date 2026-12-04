"""Accounts, opaque sessions, private workspaces and conference membership."""
from alembic import op
import sqlalchemy as sa

revision='001_accounts'
down_revision=None
branch_labels=None
depends_on=None

def upgrade():
    op.create_table('users',sa.Column('id',sa.String(36),primary_key=True),sa.Column('email',sa.String(254),nullable=False),sa.Column('display_name',sa.String(60),nullable=False),sa.Column('password_hash',sa.Text(),nullable=False),sa.Column('preferred_language',sa.String(5),nullable=False),sa.Column('created_at',sa.Integer(),nullable=False))
    op.create_index('ix_users_email','users',['email'],unique=True)
    op.create_table('sessions',sa.Column('token_hash',sa.String(64),primary_key=True),sa.Column('user_id',sa.String(36),sa.ForeignKey('users.id',ondelete='CASCADE'),nullable=False),sa.Column('expires_at',sa.Integer(),nullable=False))
    op.create_index('ix_sessions_user_id','sessions',['user_id']);op.create_index('ix_sessions_expires_at','sessions',['expires_at'])
    op.create_table('workspaces',sa.Column('user_id',sa.String(36),sa.ForeignKey('users.id',ondelete='CASCADE'),primary_key=True),sa.Column('payload',sa.Text(),nullable=False),sa.Column('version',sa.Integer(),nullable=False))
    op.create_table('conferences',sa.Column('id',sa.String(36),primary_key=True),sa.Column('owner_id',sa.String(36),sa.ForeignKey('users.id',ondelete='CASCADE'),nullable=False),sa.Column('title',sa.String(100),nullable=False),sa.Column('committee',sa.String(100),nullable=False),sa.Column('agenda',sa.String(250),nullable=False),sa.Column('mode',sa.String(12),nullable=False),sa.Column('country',sa.String(3),nullable=False),sa.Column('phase',sa.String(30),nullable=False),sa.Column('join_code',sa.String(24),nullable=False),sa.Column('status',sa.String(12),nullable=False))
    op.create_index('ix_conferences_owner_id','conferences',['owner_id']);op.create_index('ix_conferences_join_code','conferences',['join_code'],unique=True)
    op.add_column('conferences',sa.Column('sample',sa.Boolean(),nullable=False,server_default=sa.false()))
    op.create_table('memberships',sa.Column('id',sa.Integer(),primary_key=True,autoincrement=True),sa.Column('conference_id',sa.String(36),sa.ForeignKey('conferences.id',ondelete='CASCADE'),nullable=False),sa.Column('user_id',sa.String(36),sa.ForeignKey('users.id',ondelete='CASCADE'),nullable=False),sa.Column('role',sa.String(12),nullable=False),sa.UniqueConstraint('conference_id','user_id'))
    op.create_index('ix_memberships_conference_id','memberships',['conference_id']);op.create_index('ix_memberships_user_id','memberships',['user_id'])

def downgrade():
    for table in ['memberships','conferences','workspaces','sessions','users']:op.drop_table(table)
