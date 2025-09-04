# AI-Captioner

## Project Motivation
I wanted to build a practical image captioning app that combines a lightweight vision-language model served via llama.cpp with a simple web experience. The goals were to:
- Integrate a local VLM (SmolVLM) using llama.cpp for fast inference
- Expose a clean API with FastAPI
- Provide a modern, responsive frontend using Vite + React

## Project Overview
**AI-Captioner** is a web application that generates captions for images locally using `llama.cpp`. It consists of:
- A backend API (FastAPI) to orchestrate requests to `llama-server`
- A frontend (Vite + React) that streams multiple images to backend and display captions
- A local model runtime via `llama.cpp` serving SmolVLM GGUF models

**Technologies Used:**
- **Python 3.11**: Backend runtime
- **FastAPI + Uvicorn**: Backend web framework and ASGI server
- **Node.js + npm, Vite + React**: Frontend dev tooling and UI
- **llama.cpp**: Local model server (`llama-server`)
- **Hugging Face**: Model hosting for GGUF assets

These choices favor a lightweight, local-first stack with simple deployment and good performance on commodity hardware.

## Setup Instructions

### 1. Linux/macOS (Bash)
```bash
# In the directory where you want the repo cloned
bash setup.sh
# The script will:
# - Install llama.cpp build dependencies
# - Clone and build ggml-org/llama.cpp and add its bin to PATH
# - Clone prathamm-k/AI-Captioner into the current directory
# - Setup Python venv and backend dependencies
# - Setup frontend (npm install or npm ci)
# - Create models/ and download the two required GGUF files

# After setup, open three terminals and run the commands printed by the script.
```

### 2. Manual Setup (without any script usage)
```bash
# 1) Install dependencies for llama.cpp (Ubuntu/Debian)
sudo apt update
sudo apt install -y build-essential cmake git libcurl4-openssl-dev ca-certificates wget

# 2) Clone and build llama.cpp
git clone https://github.com/ggml-org/llama.cpp
cd llama.cpp
cmake -B build
cmake --build build --config Release -j"$(nproc)"
echo 'export PATH="$HOME/llama.cpp/build/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc
llama-server -h   # should print usage if installed correctly

# 3) Clone this project (into your current directory)
cd -
git clone https://github.com/prathamm-k/AI-Captioner
cd AI-Captioner

# 4) Backend setup
cd backend
python3 -m venv venv3.11
source venv3.11/bin/activate
pip install --upgrade pip
if [ -f requirements.txt ]; then pip install -r requirements.txt; fi
deactivate

# 5) Frontend setup
cd ../frontend
npm install   # or: npm ci

# 6) Models
cd ..
mkdir -p models
cd models
wget -L https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF/resolve/main/mmproj-SmolVLM-500M-Instruct-Q8_0.gguf
wget -L https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF/resolve/main/SmolVLM-500M-Instruct-Q8_0.gguf

# 7) Run (three terminals)
# Terminal 1 (from repo root):
llama-server -m ./models/SmolVLM-500M-Instruct-Q8_0.gguf \
  --mmproj ./models/mmproj-SmolVLM-500M-Instruct-Q8_0.gguf --port 8000

# Terminal 2:
cd backend
source venv3.11/bin/activate
uvicorn main:app --host 0.0.0.0 --port 8080

# Terminal 3:
cd frontend
npm run dev
```

## Project Structure
```
AI-Captioner/
├── backend/                 # FastAPI backend
│   ├── main.py              # App entrypoint (FastAPI)
│   └── venv3.11/            # Python virtual environment (created after setup)
├── frontend/                # Vite + React frontend
│   ├── src/                 # Frontend source code
│   └── package.json         # Frontend dependencies
├── models/                  # Downloaded GGUF models (created after setup)
│   ├── SmolVLM-500M-Instruct-Q8_0.gguf
│   └── mmproj-SmolVLM-500M-Instruct-Q8_0.gguf
├── setup.sh                 # Automated setup script
└── README.md                # Project documentation
```

## Function-by-Function Explanation

### Backend (`backend/main.py`)
- **FastAPI app**: Exposes endpoints to accept an image (or image URL) and request a caption.
- **Llama server client**: Forwards requests to `llama-server` with the selected model and returns the generated caption.
- **CORS/Config**: Configured to allow the frontend to call the API during development.

### Frontend (`frontend/`)
- **Image upload UI**: Upload/select an image, send it to the backend, and render the caption.
- **State management**: Tracks request state and displays errors from the API.
- **Dev server**: Runs on Vite’s dev server (default 5173) during development.

## Repository
- App: `https://github.com/prathamm-k/AI-Captioner`
- Runtime: `https://github.com/ggml-org/llama.cpp`

## Extra Details
- **Local-first**: All inference happens on your machine via `llama.cpp`.
- **Small model**: SmolVLM (GGUF) keeps resource usage modest for quick tests.
- **Extensible**: Swap models or prompts by adjusting the `llama-server` run command and backend prompt.

## Troubleshooting
- **llama-server not found**: Run `source ~/.bashrc` or open a new terminal after install.
- **Ports in use**: Ensure 8000 (llama-server) and 8080 (backend) are free; you can change ports if needed.
- **Model downloads**: If `wget` fails, check your network and ensure `ca-certificates` is installed.
- **Frontend errors**: If `npm ci` fails, try `npm install`. Ensure Node.js/npm are installed.
- **Backend deps**: If `requirements.txt` is missing, install needed packages manually.

## Contributing
Contributions are welcome! Open an issue or submit a pull request with a clear description of the change. Please follow best practices and keep changes focused.

## License
This repository is under `MIT-LICENSE`. If not provided, please contact the author for licensing details.

## Acknowledgements
- [llama.cpp](https://github.com/ggml-org/llama.cpp)
- [FastAPI](https://fastapi.tiangolo.com/)
- [Vite](https://vitejs.dev/) and [React](https://react.dev/)
- [Hugging Face](https://huggingface.co/) for hosting models

## Contact
Created by [prathamm-k](https://github.com/prathamm-k) — feel free to reach out via GitHub for questions, suggestions, or collaboration.

---
Enjoy using and extending AI-Captioner!


