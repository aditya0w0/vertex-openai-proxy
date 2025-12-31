#!/bin/bash

# Quick fix for quota project issue
# Run this if you get "quota exceeded" or "API not enabled" errors

echo "🔧 Fixing GCP quota project..."
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "❌ .env file not found. Please run ./setup.sh first"
    exit 1
fi

# Extract project ID from .env
project_id=$(grep VERTEX_PROJECT_ID .env | cut -d '=' -f2)

if [ -z "$project_id" ] || [ "$project_id" = "your-gcp-project-id" ]; then
    echo "❌ VERTEX_PROJECT_ID not set in .env file"
    read -p "Enter your GCP Project ID: " project_id
fi

echo "Setting quota project to: $project_id"
gcloud auth application-default set-quota-project "$project_id"

echo ""
echo "✅ Quota project configured!"
echo "You should be good to go now. Run: npm start"
