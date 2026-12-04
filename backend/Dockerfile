FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home mun && mkdir /data && chown mun:mun /data
COPY . .
ENV DATABASE_URL=sqlite:////data/mun.db
USER mun
EXPOSE 8000
CMD ["sh", "-c", "python -m alembic -c alembic.ini upgrade head && python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"]
