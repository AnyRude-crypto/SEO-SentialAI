# Start the backend server using the VENV python (not Anaconda)
Write-Host "Starting SEO Analyzer backend from VENV..." -ForegroundColor Cyan
Write-Host "Python: .\venv\Scripts\python.exe" -ForegroundColor Gray
Write-Host ""

& ".\venv\Scripts\python.exe" -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
