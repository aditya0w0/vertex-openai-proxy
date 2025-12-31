#!/bin/bash

# Fix 403 Permission Denied Error
# This script enables required APIs and sets up auth + quota project.

PROJECT_ID=""

if [ -f .env ]; then
	PROJECT_ID=$(grep -E '^VERTEX_PROJECT_ID=' .env | head -n 1 | cut -d '=' -f2-)
fi

if [ -z "$PROJECT_ID" ] || [ "$PROJECT_ID" = "your-gcp-project-id" ]; then
	read -p "Enter your GCP Project ID: " PROJECT_ID
fi

if [ -z "$PROJECT_ID" ]; then
	echo "❌ No project ID provided."
	exit 1
fi

echo "🔧 Fixing 403 Permission Denied..."
echo ""

echo "Step 1: Authenticating with gcloud..."
gcloud auth login

echo ""
echo "Step 2: Setting active project..."
gcloud config set project "$PROJECT_ID"

echo ""
echo "Step 3: Enabling Vertex AI API..."
gcloud services enable aiplatform.googleapis.com

echo ""
echo "Step 4: Setting up Application Default Credentials..."
gcloud auth application-default login
gcloud auth application-default set-quota-project "$PROJECT_ID"

echo ""
echo "✅ All done! Try running npm start again."
