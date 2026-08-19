echo ========================================================
echo Compiling Smart Warehouse and Inventory Management System
echo ========================================================

gcc -Iinclude -Wall -std=c99 -o warehouse.exe src/main.c src/linear_ds.c src/hierarchical_ds.c src/search_sort.c src/algorithms.c

if %ERRORLEVEL% EQU 0 (
    echo [SUCCESS] warehouse.exe compiled successfully!
) else (
    echo [ERROR] Compilation failed. Please inspect errors above.
)
