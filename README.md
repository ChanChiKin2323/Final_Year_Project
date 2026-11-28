# Final Year Project

## Prerequisites
- Node.js
- npm

## Setup & Installation

Since I download this folder from github, there is no "node_modules" is excluded from this submission, install dependencies in both folders(backend & frontend) before running the project.

### 1. Backend

Open a terminal and navigate to the backend folder:
1. cd backend
2. npm install
3. npm run server

### 2. Frontend

Open a terminal and navigate to the frontend folder:
1. cd frontend
2. npm install
3. npm run dev

### If given error message after input cd backend/frontend, you can input following command first:
1. cd Final_Year_Project-main


### Setup each time(If you already install modules in different backend and frontend)
1. Terminal A: cd Final_Year_Project-main -> cd backend -> npm run server
2. Terminal B(optional): cd Final_Year_Project-main -> cd backend -> npx inngest-cli@latest dev -u http://localhost:3000/api/inngest
3. Terminal C: cd Final_Year_Project-main -> cd frontend -> npm run dev


### If the database disconnected:
1. create a .env file in backend
2. copy the following words into .env file:

MONGODB_URI=mongodb+srv://456jackyabc_db_user:67583214Ab@cluster0.nqpplsz.mongodb.net
TMDB_API_KEY=eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJhYzM0NGRjYWFjMDllZWE2NGExYzJjYzE1MWZiZDc1YiIsIm5iZiI6MTc5MDA1OTEwMi4yNTYsInN1YiI6IjZhYjIyMjVlNjI2MzJjODM2YTMzNmEyNyIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.8vBFzVShl-x6dweRWTiH2cIH52OQJ32Pi_rYRwIjgY0
CLERK_PUBLISHABLE_KEY=pk_test_ZGVjZW50LXNhd2ZseS05ODQ0LmNsZXJrLmFjY291bnRzLmRldiQ
CLERK_SECRET_KEY=sk_test_MkAIeagp49x3PPtYIjte85eD6I0nTCb2Kh7Au8OoVN
CLERK_WEBHOOK_SECRET=
INNGEST_DEV=1

3. Restart the terminal
      