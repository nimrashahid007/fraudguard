FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Train the demo model at build time so the API has one to load.
# Skip this line and mount a real model if you're bringing your own.
RUN python ml/train_model.py --n 20000 || true

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
