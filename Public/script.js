// public/script.js

let currentUser = null;
let isRegistering = false;
let countdownIntervals = {}; // Store intervals to clear them later

// --- AUTHENTICATION FUNCTIONS ---

function toggleAuthMode() {
    isRegistering = !isRegistering;
    // document.getElementById('form-title').innerText = isRegistering ? 'Register' : 'Login';
    // document.getElementById('action-btn').innerText = isRegistering ? 'Register' : 'Login';
    document.getElementById('welcome-subtitle').innerText = isRegistering 
    ? 'Start managing your tasks'
    : 'Sign in to your task board';
    document.getElementById('email').style.display = isRegistering ? 'block' : 'none';
    document.getElementById('toggle-auth').innerText = isRegistering 
        ? 'Already have an account? Login' 
        : "Don't have an account? Register";
    document.getElementById('auth-message').innerText = '';
}

async function handleAuth() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const email = document.getElementById('email').value;
    const msgBox = document.getElementById('auth-message');

    if (!username || !password) {
        msgBox.innerText = 'Please fill in all fields';
        msgBox.style.color = 'red';
        return;
    }

    const endpoint = isRegistering ? '/api/register' : '/api/login';
    const body = isRegistering 
        ? { username, password, email } 
        : { username, password };

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await res.json();

        if (res.ok) {
            if (isRegistering) {
                msgBox.innerText = 'Registration successful! Please login.';
                msgBox.style.color = 'green';
                toggleAuthMode();
            } else {                currentUser = { id: data.userId, username: data.username };
                showDashboard();
            }
        } else {
            msgBox.innerText = data.message;
            msgBox.style.color = 'red';
        }
    } catch (err) {
        console.error(err);
        msgBox.innerText = 'Server error';
    }
}

function showDashboard() {
    document.getElementById('auth-container').style.display = 'none';
    document.getElementById('dashboard-container').style.display = 'block';
    document.getElementById('user-display').innerText = currentUser.username;
    loadTasks();
}

function logout() {
    currentUser = null;
    document.getElementById('auth-container').style.display = 'flex';
    document.getElementById('dashboard-container').style.display = 'none';
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    // Clear existing countdowns
    Object.values(countdownIntervals).forEach(clearInterval);
    countdownIntervals = {};
}

// --- TASK MANAGEMENT FUNCTIONS ---

async function loadTasks() {
    if (!currentUser) return;
    try {
        const res = await fetch(`/api/tasks/${currentUser.id}`);
        const tasks = await res.json();
        renderTasks(tasks);
    } catch (err) {
        console.error('Failed to load tasks', err);
    }
}

async function addTask() {
    const title = document.getElementById('task-title').value;
    const desc = document.getElementById('task-desc').value;
    const deadline = document.getElementById('task-deadline').value;

    if (!title || !deadline) {        alert('Title and Deadline are required');
        return;
    }

    try {
        const res = await fetch('/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: currentUser.id,
                title,
                description: desc,
                deadline
            })
        });
        
        if (res.ok) {
            document.getElementById('task-title').value = '';
            document.getElementById('task-desc').value = '';
            document.getElementById('task-deadline').value = '';
            loadTasks();
        }
    } catch (err) {
        console.error(err);
    }
}

async function deleteTask(taskId) {
    if(!confirm('Are you sure?')) return;
    try {
        await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
        loadTasks();
    } catch (err) {
        console.error(err);
    }
}

async function toggleComplete(taskId, currentStatus) {
    // Find the task object from DOM to get other details
    // Note: In a real app, you'd fetch the specific task or store state better
    // Here we just reload to keep it simple, or optimistically update
    try {
        // We need to fetch the task first to get full details for PUT
        const res = await fetch(`/api/tasks/${currentUser.id}`);
        const tasks = await res.json();
        const task = tasks.find(t => t.id === taskId);
        
        if(task) {
            await fetch(`/api/tasks/${taskId}`, {
                method: 'PUT',                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...task,
                    completed: !currentStatus
                })
            });
            loadTasks();
        }
    } catch (err) {
        console.error(err);
    }
}

function renderTasks(tasks) {
    const container = document.getElementById('tasks-container');
    container.innerHTML = '';

    tasks.forEach(task => {
        const div = document.createElement('div');
        div.className = `task-card ${task.completed ? 'completed' : ''}`;
        div.id = `task-${task.id}`;
        
        div.innerHTML = `
            <div class="task-header">
                <strong>${task.title}</strong>
                <div class="task-actions">
                    <button class="btn-complete" onclick="toggleComplete(${task.id}, ${task.completed})">
                        ${task.completed ? 'Undo' : 'Complete'}
                    </button>
                    <button class="btn-delete" onclick="deleteTask(${task.id})">Delete</button>
                </div>
            </div>
            <p>${task.description}</p>
            <small>Deadline: ${new Date(task.deadline).toLocaleString()}</small>
            ${!task.completed ? `<div class="countdown" id="countdown-${task.id}">Calculating...</div>` : ''}
        `;
        container.appendChild(div);

        if (!task.completed) {
            startCountdown(task.id, task.deadline);
        }
    });
}

// --- COUNTDOWN & ALARM SYSTEM ---

function startCountdown(taskId, deadlineStr) {
    const deadline = new Date(deadlineStr).getTime();
    const element = document.getElementById(`countdown-${taskId}`);
        if (countdownIntervals[taskId]) clearInterval(countdownIntervals[taskId]);

    const interval = setInterval(() => {
        const now = new Date().getTime();
        const distance = deadline - now;

        if (distance < 0) {
            clearInterval(interval);
            element.innerText = "TIME'S UP!";
            element.style.color = "red";
            playAlarm();
            // Optionally mark as overdue in UI
        } else {
            const days = Math.floor(distance / (1000 * 60 * 60 * 24));
            const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((distance % (1000 * 60)) / 1000);
            
            element.innerText = `Time Left: ${days}d ${hours}h ${minutes}m ${seconds}s`;
        }
    }, 1000);

    countdownIntervals[taskId] = interval;
}

function playAlarm() {
    const audio = document.getElementById('alarm-sound');
    audio.play().catch(e => console.log("Audio play failed (user interaction needed first):", e));
    alert("A task deadline has been reached!");
}