#!/bin/bash

# Vertex AI OpenAI Proxy - One-Time Setup Script
echo "🚀 Setting up Vertex AI OpenAI Proxy..."
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

echo "✅ Node.js found: $(node --version)"
echo ""

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo "⚠️  gcloud CLI not found. You'll need to install it for authentication."
    echo "   Visit: https://cloud.google.com/sdk/docs/install"
    echo ""
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo ""
    echo "🔧 Creating .env file..."
    
    # Prompt for GCP Project ID
    read -p "Enter your GCP Project ID: " project_id
    
    # Prompt for region (with default)
    read -p "Enter Vertex AI region [us-central1]: " region
    region=${region:-us-central1}
    
    # Prompt for port (with default)
    read -p "Enter server port [3000]: " port
    port=${port:-3000}
    
    # Create .env file
    cat > .env << EOF
# Vertex AI Configuration
VERTEX_PROJECT_ID=$project_id
VERTEX_LOCATION=$region

# Server Configuration
PORT=$port
EOF
    
    echo "✅ .env file created successfully!"
else
    echo ""
    echo "✅ .env file already exists, reading configuration"

    project_id=$(grep -E '^VERTEX_PROJECT_ID=' .env | head -n 1 | cut -d '=' -f2-)
    region=$(grep -E '^VERTEX_LOCATION=' .env | head -n 1 | cut -d '=' -f2-)
    port=$(grep -E '^PORT=' .env | head -n 1 | cut -d '=' -f2-)

    if [ -z "$region" ]; then
        region="us-central1"
    fi
    if [ -z "$port" ]; then
        port="3000"
    fi

    if [ -z "$project_id" ] || [ "$project_id" = "your-gcp-project-id" ]; then
        echo ""
        echo "⚠️  Your .env has a placeholder or missing VERTEX_PROJECT_ID."
        read -p "Enter your GCP Project ID: " project_id

        if [ -n "$project_id" ]; then
            # Replace existing VERTEX_PROJECT_ID line if present, otherwise append.
            if grep -qE '^VERTEX_PROJECT_ID=' .env; then
                sed -i.bak "s/^VERTEX_PROJECT_ID=.*/VERTEX_PROJECT_ID=$project_id/" .env
            else
                echo "VERTEX_PROJECT_ID=$project_id" >> .env
            fi
            rm -f .env.bak
            echo "✅ Updated VERTEX_PROJECT_ID in .env"
        fi
    fi
fi

echo ""

# Setup authentication
echo "🔐 Setting up authentication..."
echo ""
echo "Choose authentication method:"
echo "1) Use gcloud CLI (recommended for development)"
echo "2) Use service account key file"
echo "3) Skip authentication setup (I'll do it later)"
echo ""
read -p "Enter choice [1-3]: " auth_choice

case $auth_choice in
    1)
        if command -v gcloud &> /dev/null; then
            echo "Authenticating with gcloud..."
            gcloud auth application-default login
            
            # Set quota project to avoid billing errors
            if [ -n "$project_id" ]; then
                echo "Setting quota project..."
                gcloud auth application-default set-quota-project "$project_id"
            fi
            
            echo "✅ Authentication complete!"
        else
            echo "❌ gcloud CLI not found. Please install it first."
        fi
        ;;
    2)
        read -p "Enter path to service account key file: " key_path
        if [ -f "$key_path" ]; then
            export GOOGLE_APPLICATION_CREDENTIALS="$key_path"
            echo "export GOOGLE_APPLICATION_CREDENTIALS=\"$key_path\"" >> ~/.bashrc
            echo "export GOOGLE_APPLICATION_CREDENTIALS=\"$key_path\"" >> ~/.zshrc
            echo "✅ Service account key configured!"
        else
            echo "❌ Key file not found at: $key_path"
        fi
        ;;
    3)
        echo "⏭️  Skipping authentication setup"
        ;;
esac

echo ""
echo "✨ Setup complete!"
echo ""
echo "🎯 Next steps:"
echo "   1. Start the server: npm start"
echo "   2. Test the endpoint: npm run test"
echo "   3. View the server at: http://localhost:${port:-3000}"
echo ""
echo "📖 For more information, see README.md"
echo ""
