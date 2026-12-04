from alembic import context
from app.config import Settings
from app.database import Base, make_engine
from app import models

config=context.config
target_metadata=Base.metadata
url=config.get_main_option('sqlalchemy.url') or Settings().database_url
if context.is_offline_mode():
    context.configure(url=url,target_metadata=target_metadata,literal_binds=True)
    with context.begin_transaction():context.run_migrations()
else:
    with make_engine(url).connect() as connection:
        context.configure(connection=connection,target_metadata=target_metadata,render_as_batch=url.startswith('sqlite'))
        with context.begin_transaction():context.run_migrations()
