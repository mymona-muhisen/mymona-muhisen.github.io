@echo off
cd /d "%~dp0"
git add src/projects.json
git commit -m "Update the project list"
git push
pause
