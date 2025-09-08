@echo off
echo AvTheory Flight Simulator - Asset Copy Script
echo ==============================================
echo.
echo This script will help you copy the AvTheory logo files to the correct location.
echo.
echo STEP 1: Copy the AvTheoryAi_logo.png file to:
echo   src\renderer\assets\images\AvTheoryAi_logo.png
echo.
echo STEP 2: (Optional) Copy bg_bluedark.png file to:
echo   src\renderer\assets\images\bg_bluedark.png
echo.
echo STEP 3: Run the build command:
echo   npm run build
echo.
echo STEP 4: Launch the application:
echo   npm start
echo.
echo Press any key to continue...
pause > nul

if exist "src\renderer\assets\images\AvTheoryAi_logo.png" (
    echo ✅ AvTheoryAi_logo.png found!
    echo Building application...
    npm run build
    echo.
    echo Launching application...
    npm start
) else (
    echo ❌ AvTheoryAi_logo.png not found!
    echo Please copy the logo file to: src\renderer\assets\images\AvTheoryAi_logo.png
    echo Then run this script again.
    pause
)