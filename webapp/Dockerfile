FROM node:22-slim AS frontend-build
WORKDIR /app/frontend
COPY webapp/frontend/package*.json ./
RUN npm install
COPY webapp/frontend/ ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY webapp/backend/requirements.txt ./webapp/backend/requirements.txt
RUN pip install --no-cache-dir -r webapp/backend/requirements.txt
COPY firmware/ ./firmware/
COPY docs/ ./docs/
COPY designs/ ./designs/
COPY colab/ ./colab/
COPY presentation/ ./presentation/
COPY webapp/backend/ ./webapp/backend/
COPY --from=frontend-build /app/frontend/dist ./webapp/frontend/dist

EXPOSE 8000
CMD ["sh", "-c", "uvicorn webapp.backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
