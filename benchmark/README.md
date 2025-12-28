# Hybrid Classroom Benchmark

This directory contains scripts to stress-test the Hybrid Classroom application using Puppeteer.

## Prerequisites
1.  Node.js installed.
2.  Install dependencies:
    ```bash
    npm install puppeteer
    ```

## Running the Benchmark

1.  **Start the Signaling Server**:
    ```bash
    cd signaling-server
    npx ts-node src/index.ts
    ```

2.  **Start the Client**:
    ```bash
    cd client
    npm run dev
    ```

3.  **Run the Load Test**:
    By default, this launches **5** students.
    ```bash
    node benchmark/load_test.js
    ```

### Configuring Load
To test **50 students**, modify `benchmark/load_test.js`:
```javascript
const NUM_STUDENTS = 50; 
```
*Note: This requires a powerful CPU and ~4GB+ RAM.*

## What it does
- Launches Headless Chrome instances.
- Injects a fake video stream (bouncing ball canvas) to simulate camera/screen.
- Auto-joins the class as "Student".
- Holds the connection for 60 seconds (configurable).
