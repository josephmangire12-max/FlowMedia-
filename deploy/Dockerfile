FROM python:3.12-slim
WORKDIR /app
COPY index.html server.py /app/
# production config WITHOUT the API key (the key comes from the FLOW_API_KEY environment variable)
COPY deploy/config.prod.js /app/config.js
ENV PORT=8000
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8000/healthz',timeout=4)"
CMD ["python", "server.py"]
