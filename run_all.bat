@echo off
cd /d "%~dp0"
set PYTHONIOENCODING=utf-8
set PYTHONUTF8=1

rem --- find python (anaconda first, WindowsApps python is only a stub) ---
set PY=
if exist "%USERPROFILE%\anaconda3\python.exe" set PY="%USERPROFILE%\anaconda3\python.exe"
if not defined PY if exist "%USERPROFILE%\miniconda3\python.exe" set PY="%USERPROFILE%\miniconda3\python.exe"
if not defined PY set PY=py

rem --- find mongosh ---
set MSH=mongosh
where mongosh >nul 2>nul || set MSH="%LOCALAPPDATA%\Programs\mongosh\mongosh.exe"

rem --- create .env if missing ---
if exist ".env" goto readenv
echo.
echo File .env not found.
echo Paste connection string mongodb+srv://... (right mouse click) and press Enter:
set /p URI=
if "%URI%"=="" goto noenv
>".env" echo MONGO_URI=%URI%

:readenv
for /f "usebackq tokens=1,* delims==" %%a in (".env") do if "%%a"=="MONGO_URI" set MONGO_URI=%%b
if "%MONGO_URI%"=="" goto noenv

echo.
echo Working, it takes a few minutes. Do not close this window...

> output.txt 2>&1 (
echo ===== python version =====
%PY% --version
echo ===== mongosh version =====
%MSH% --version
echo ===== pip install =====
%PY% -m pip install -q -r requirements.txt || %PY% -m pip install -q pymongo pandas python-dotenv tqdm
echo ===== 01_load_data.py =====
%PY% scripts\01_load_data.py
echo ===== 02_transform.js =====
%MSH% "%MONGO_URI%" --quiet --file scripts\02_transform.js
echo ===== part2_queries.js =====
%MSH% "%MONGO_URI%" --quiet --file queries\part2_queries.js
echo ===== part3_indexes.js =====
%MSH% "%MONGO_URI%" --quiet --file part3_indexes.js
echo ===== DONE =====
)

echo Done. Result is in output.txt
pause
exit /b

:noenv
echo Connection string is empty. Run run_all.bat again and paste it.
pause
