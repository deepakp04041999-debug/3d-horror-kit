@echo off
cd /d "%~dp0.."
echo Serving Ghost-Series 3D Horror Kit at http://localhost:8080/01-interactive-3d/
python -m http.server 8080
