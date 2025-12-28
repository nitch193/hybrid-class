const puppeteer = require('puppeteer');

// Config
const TARGET_URL = 'https://localhost:5173'; // Make sure this matches your local client URL
const NUM_STUDENTS = 60; // Start small, increase to 50 later
const HEADLESS = true;

// Fake Stream Injection Script
// We override getDisplayMedia to return a fake canvas stream (bouncing ball)
// This bypasses permission prompts and generates actual video traffic.
const INJECT_FAKE_STREAM = () => {
    window.navigator.mediaDevices.getDisplayMedia = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 480;
        const ctx = canvas.getContext('2d');

        // Animation loop for dynamic video content
        let x = 0;
        let speed = 5;
        setInterval(() => {
            ctx.fillStyle = '#eee';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = 'red';
            ctx.beginPath();
            ctx.arc(x, 240, 50, 0, Math.PI * 2);
            ctx.fill();

            x += speed;
            if (x > canvas.width || x < 0) speed = -speed;

            // Add timestamp to ensure frames change
            ctx.fillStyle = 'black';
            ctx.font = '20px Arial';
            ctx.fillText(new Date().toISOString(), 20, 40);
        }, 30); // ~30 fps

        const stream = canvas.captureStream(30);
        return stream;
    };
};

async function runBenchmark() {
    console.log(`Starting Benchmark: Spawning ${NUM_STUDENTS} students...`);
    const browser = await puppeteer.launch({
        headless: HEADLESS,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--ignore-certificate-errors', // Vital for self-signed certs
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream'
        ]
    });

    const students = [];

    for (let i = 0; i < NUM_STUDENTS; i++) {
        try {
            const page = await browser.newPage();

            // Enable console log from page
            page.on('console', msg => console.log(`[Student ${i}]:`, msg.text()));

            await page.goto(TARGET_URL);

            // Inject the fake stream override BEFORE they click join
            await page.evaluate(INJECT_FAKE_STREAM);

            // Interact with UI
            // 1. Set Role to Student (it's default, but good to ensure)
            await page.select('select', 'student');

            // 2. Set User ID (Random is default, but let's make it readable)
            const userId = `bench-student-${i}`;
            await page.evaluate((uid) => {
                const inputs = document.querySelectorAll('input');
                // Assuming 1st input is UserID. Check App.tsx labels logic or use placeholder/class.
                // Based on App.tsx structure: 
                // Input 1: UserID, Input 2: Signaling, Input 3: Room.
                if (inputs[0]) {
                    inputs[0].value = uid;
                    // Dispatch event requires React to notice change
                    inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
                }
            }, userId);

            // 3. Click Join
            await page.click('button');

            console.log(`Student ${i} (${userId}) joined.`);
            students.push(page);

            // Stagger joins slightly to avoid hammering signaling server instantly
            await new Promise(r => setTimeout(r, 500));

        } catch (e) {
            console.error(`Failed to launch student ${i}:`, e);
        }
    }

    console.log('All students joined. Running for 60 seconds...');

    // Keep alive
    await new Promise(resolve => setTimeout(resolve, 60000));

    console.log('Closing benchmark...');
    await browser.close();
}

runBenchmark();
