# Used by Railway (and any Docker host). Railway injects PORT; server.py listens on it.
FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1
COPY server.py index.html config.js /app/
CMD ["python", "server.py"]
