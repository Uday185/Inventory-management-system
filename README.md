# DSA-Based Smart Warehouse and Inventory Optimization System

<p align="center">
  <b>A C-Based Data Structures and Algorithms Project</b>
</p>

## Project Description

The **DSA-Based Smart Warehouse and Inventory Optimization System** is a C-based project designed to demonstrate the practical implementation of Data Structures and Algorithms in warehouse management and logistics operations.

The system applies different data structures and algorithms to solve common warehouse-related problems, including inventory organization, order processing, product pricing evaluation, warehouse route planning, and cargo capacity optimization.

The project combines a C-based algorithmic implementation with a web-based user interface developed using HTML, CSS, and JavaScript.

It demonstrates how fundamental DSA concepts can be used to develop an organized and efficient warehouse management solution.

## Key Features

- **Inventory Management:** Organizes product records using Linked Lists.
- **Pricing Evaluator:** Demonstrates Stack-based expression evaluation.
- **Order Management:** Processes pending orders using the Queue data structure.
- **Hierarchical Catalog:** Uses Binary Trees and Binary Search Trees for product organization.
- **Tree Traversals:** Implements Inorder, Preorder, and Postorder traversal.
- **Warehouse Navigation:** Represents warehouse zones using Graphs.
- **Graph Traversal:** Implements Breadth-First Search (BFS) and Depth-First Search (DFS).
- **Shortest Route Optimization:** Uses Dijkstra's Shortest Path Algorithm.
- **Cargo Optimization:** Implements 0/1 Knapsack using Dynamic Programming.
- **Fractional Cargo Optimization:** Uses the Greedy approach for Fractional Knapsack.
- **Searching and Sorting:** Demonstrates algorithms for product organization and retrieval.
- **Performance Benchmarking:** Displays algorithm complexity and performance-related metrics.
- **Interactive Dashboard:** Provides a visual interface for accessing the project modules.

## Project Modules

| Module | Data Structure / Algorithm | Application |
|---|---|---|
| Inventory Stock Catalog | Linked List | Dynamic product management |
| Pricing Evaluator | Stack | Expression evaluation |
| Pending Order Queue | Queue | FIFO order processing |
| Hierarchical Catalog | Binary Tree / BST | Product organization |
| Tree Traversals | Inorder, Preorder, Postorder | Catalog traversal |
| Warehouse Navigation | Graph | Warehouse zone representation |
| Graph Traversal | BFS and DFS | Zone exploration |
| Route Optimization | Dijkstra | Shortest-distance calculation |
| Cargo Optimization | 0/1 Knapsack | Capacity optimization |
| Fractional Cargo | Greedy Algorithm | Value-to-weight optimization |
| Inventory Search | Searching Algorithms | Product lookup |
| Inventory Sorting | Sorting Algorithms | Product arrangement |
| Performance Analysis | Algorithm Benchmarking | Performance comparison |

## System Architecture

The project follows a modular architecture in which individual data structures and algorithms perform specific warehouse operations.

### 1. Presentation Layer
The presentation layer provides the web-based dashboard through which users interact with the system.

Technologies:
- HTML
- CSS
- JavaScript

### 2. Application and Module Layer
This layer organizes the warehouse operations into separate modules:

- Inventory Management
- Pricing Evaluation
- Order Processing
- Hierarchical Catalog
- Warehouse Navigation
- Cargo Optimization
- Searching and Sorting

### 3. Data Structure Layer
This layer contains the fundamental data structures used by the project:

- Linked Lists
- Stacks
- Queues
- Binary Trees
- Binary Search Trees
- Graphs

### 4. Algorithm Layer
This layer performs the computational operations:

- Tree Traversals
- BFS and DFS
- Dijkstra's Algorithm
- Searching and Sorting
- Dynamic Programming
- Greedy Optimization

### 5. Output Layer
The output layer presents the results of the implemented operations, such as inventory information, traversal results, shortest routes, cargo optimization results, and algorithm performance metrics.

## System Architecture Diagram

```mermaid
flowchart TD
    A["User"] --> B["Web-Based Dashboard"]

    B --> C["Application Modules"]

    C --> D["Inventory Management"]
    C --> E["Pricing Evaluator"]
    C --> F["Order Management"]
    C --> G["Warehouse Navigation"]
    C --> H["Cargo Optimization"]
    C --> I["Searching & Sorting"]

    D --> J["Linked List"]
    E --> K["Stack"]
    F --> L["Queue"]
    G --> M["Graph"]
    G --> N["BFS / DFS / Dijkstra"]
    H --> O["Dynamic Programming"]
    H --> P["Greedy Algorithm"]
    I --> Q["Searching & Sorting Algorithms"]

    J --> R["C-Based Processing"]
    K --> R
    L --> R
    M --> R
    N --> R
    O --> R
    P --> R
    Q --> R

    R --> S["Results and Performance Output"]
    S --> B
```

## System Flow Diagram

```mermaid
flowchart TD
    A([Start]) --> B["Open Smart Warehouse Dashboard"]
    B --> C["Select a Module"]

    C --> D["Inventory Management"]
    C --> E["Pricing Evaluation"]
    C --> F["Order Processing"]
    C --> G["Warehouse Routing"]
    C --> H["Cargo Optimization"]
    C --> I["Algorithm Benchmarking"]

    D --> J["Process Inventory Records"]
    E --> K["Evaluate Expression Using Stack"]
    F --> L["Process Orders Using Queue"]
    G --> M["Apply Graph Traversal / Dijkstra"]
    H --> N["Apply Knapsack Algorithms"]
    I --> O["Execute Searching and Sorting"]

    J --> P["Display Results"]
    K --> P
    L --> P
    M --> P
    N --> P
    O --> P

    P --> Q{"Continue?"}
    Q -->|Yes| C
    Q -->|No| R([End])
```

## Technologies Used

| Technology | Purpose |
|---|---|
| C Programming | Core data structures and algorithms |
| GCC / MinGW | C compiler |
| HTML5 | Webpage structure |
| CSS3 | User interface styling |
| JavaScript | Interface interaction and display logic |
| Visual Studio Code | Development environment |
| Git | Version control |
| GitHub | Source code hosting and project documentation |

## Software Requirements

| Software | Requirement |
|---|---|
| Operating System | Windows 10 / Windows 11 |
| Code Editor | Visual Studio Code |
| Programming Language | C |
| Compiler | GCC / MinGW |
| Web Browser | Google Chrome, Microsoft Edge, or Firefox |
| Frontend Technologies | HTML, CSS, JavaScript |
| Version Control | Git |
| Repository Hosting | GitHub |

## Hardware Requirements

| Component | Minimum Requirement | Recommended Requirement |
|---|---|---|
| Processor | Intel Core i3 or equivalent | Intel Core i5 or equivalent |
| RAM | 4 GB | 8 GB or above |
| Storage | 500 MB free space | 1 GB or above |
| Display | 1366 × 768 resolution | Full HD display |
| Keyboard | Standard keyboard | Standard keyboard |
| Mouse | Standard mouse | Standard mouse |

## Project Implementation Phases

### Phase 1 – Non-Linear Data Structures
- Binary Tree
- Binary Search Tree
- Tree Traversals
- Graph Representation
- BFS
- DFS

### Phase 2 – Linear Data Structures
- Linked List
- Stack Operations
- Queue Operations
- Inventory Management
- Pricing Expression Evaluation
- Pending Order Processing

### Phase 3 – Warehouse and Cargo Optimization
- Dijkstra's Shortest Path Algorithm
- 0/1 Knapsack using Dynamic Programming
- Fractional Knapsack using Greedy Algorithm
- Warehouse Route Optimization
- Cargo Capacity Evaluation

### Phase 4 – Integration and Performance Evaluation
- Searching Algorithms
- Sorting Algorithms
- Algorithm Performance Benchmarking
- Web Interface Integration
- Module Testing and Validation

## How to Run the Project

### Step 1: Clone the Repository

```bash
git clone https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
```

### Step 2: Open the Project Folder

```bash
cd YOUR-REPOSITORY
```

### Step 3: Compile the C Program

Use the GCC compiler to compile the C source files.

Example:

```bash
gcc main.c -o smart_warehouse.exe
```

If your project uses multiple C source files, include the required source files in the compilation command.

Example:

```bash
gcc main.c inventory.c linkedlist.c stack.c queue.c tree.c bst.c graph.c search.c sorting.c algorithms.c -o smart_warehouse.exe
```

Use the actual source files present in your repository and avoid including empty or duplicate source files.

### Step 4: Run the Executable

```bash
.\smart_warehouse.exe
```

### Step 5: Open the Web Interface

Open the project's main HTML file in a supported web browser.

**Note:** The C executable and web interface must use the integration mechanism implemented in the project to exchange data. Opening the HTML file alone does not automatically execute the C program.

## Learning Outcomes

This project provides practical experience in:

- Understanding and implementing linear and non-linear data structures.
- Applying searching and sorting algorithms.
- Understanding graph representation and traversal.
- Implementing shortest-path algorithms.
- Solving optimization problems using Dynamic Programming and Greedy techniques.
- Organizing a software project into modular components.
- Integrating a web-based interface with algorithmic functionality.
- Using Git and GitHub for source code management.

## Future Enhancements

- Database integration for persistent inventory storage.
- User authentication and role-based access.
- Real-time inventory updates.
- Barcode and QR code integration.
- Warehouse analytics and reporting.
- Advanced route optimization.
- Cloud-based inventory management.

## Conclusion

The DSA-Based Smart Warehouse and Inventory Optimization System demonstrates the practical application of Data Structures and Algorithms in warehouse operations. By combining inventory organization, order processing, graph-based navigation, cargo optimization, and algorithm performance evaluation, the project connects theoretical computer science concepts with practical software development.

It serves as an educational implementation of DSA concepts using C programming and a web-based interface.

## Author

**Developed as an academic Data Structures and Algorithms project.**

**Technologies:** C | DSA | HTML | CSS | JavaScript | GCC | Git | GitHub
