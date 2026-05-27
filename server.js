// server.js
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const nodemailer = require('nodemailer');
const cron = require('node-cron');
const path = require('path');

const app = express();
const PORT = process.env.PORT||3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- IN-MEMORY STORAGE ---
let users = [];
let tasks = [];
let nextUserId = 1;
let nextTaskId = 1;

// --- EMAIL CONFIGURATION ---
let transporter = nodemailer.createTransport({
    service:'gmail',
    // host: "smtp.ethereal.email",
    // port: 587,
    // secure: false,
    auth: {
        user:'yourgmail@gmail.com',
        pass:'your_16_char_app_password'
        // user: 'your_ethereal_user@ethereal.email',
        // pass: 'your_ethereal_pass'
    }
});

async function sendReminderEmail(toEmail, taskTitle, deadline) {
    try {
        let info = await transporter.sendMail({
            from: '"Task Manager" <noreply@taskmanager.com>',
            to: toEmail,
            subject: `Reminder: Task "${taskTitle}" is due soon!`,
            text: `Your task "${taskTitle}" is due at ${new Date(deadline).toLocaleString()}.`,
        });
        console.log("Email sent: %s", info.messageId);
    } catch (error) {
        console.error("Error sending email:", error);
    }
}

cron.schedule('* * * * *', () => {
    const now = new Date();
    tasks.forEach(task => {        if (!task.completed && !task.reminderSent) {
            const deadline = new Date(task.deadline);
            const timeDiff = deadline - now;
            if (timeDiff > 0 && timeDiff <= 900000) {
                const user = users.find(u => u.id === task.userId);
                if (user) {
                    sendReminderEmail(user.email, task.title, task.deadline);
                    task.reminderSent = true;
                    console.log(`Reminder sent for task: ${task.title}`);
                }
            }
        }
    });
});

// --- AUTH ROUTES ---
app.post('/api/register', (req, res) => {
    const { username, password, email } = req.body;
    if (!username || !password || !email) {
        return res.status(400).json({ message: 'All fields required' });
    }
    if (users.find(u => u.username === username)) {
        return res.status(400).json({ message: 'Username exists' });
    }
    const newUser = { id: nextUserId++, username, password, email };
    users.push(newUser);
    res.json({ message: 'Registered', userId: newUser.id });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const user = users.find(u => u.username === username && u.password === password);
    if (user) {
        res.json({ message: 'Login successful', userId: user.id, username: user.username });
    } else {
        res.status(401).json({ message: 'Invalid credentials' });
    }
});

// --- TASK CRUD ---
app.post('/api/tasks', (req, res) => {
    const { userId, title, description, deadline } = req.body;
    if (!userId || !title || !deadline) {
        return res.status(400).json({ message: 'Missing fields' });
    }
    const newTask = {
        id: nextTaskId++,
        userId,
        title,
        description: description || '',        deadline,
        completed: false,
        reminderSent: false
    };
    tasks.push(newTask);
    res.json({ message: 'Task created', task: newTask });
});

app.get('/api/tasks/:userId', (req, res) => {
    const userId = parseInt(req.params.userId);
    const userTasks = tasks.filter(t => t.userId === userId);
    res.json(userTasks);
});

app.put('/api/tasks/:taskId', (req, res) => {
    const taskId = parseInt(req.params.taskId);
    const { title, description, deadline, completed } = req.body;
    const taskIndex = tasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) {
        return res.status(404).json({ message: 'Task not found' });
    }
    tasks[taskIndex] = { ...tasks[taskIndex], title, description, deadline, completed };
    res.json({ message: 'Task updated', task: tasks[taskIndex] });
});

app.delete('/api/tasks/:taskId', (req, res) => {
    const taskId = parseInt(req.params.taskId);
    const taskIndex = tasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) {
        return res.status(404).json({ message: 'Task not found' });
    }
    tasks.splice(taskIndex, 1);
    res.json({ message: 'Task deleted' });
});

// Serve Frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});