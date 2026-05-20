import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from './store';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import Login from './components/Login';
import Register from './components/Register';
import ForgotPassword from './components/ForgotPassword';
import ResetPassword from './components/ResetPassword';
import Home from './components/Home';
import Search from './components/Search';
import CreatePost from './components/CreatePost';
import Trending from './components/Trending';
import Profile from './components/Profile';
import Notifications from './components/Notifications';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './App.css';

const App: React.FC = () => {
  const { user } = useSelector((state: RootState) => state.auth);

  return (
    <ThemeProvider>
      <Router>
        <div className="App min-vh-100" style={{ backgroundColor: 'var(--ig-bg)', color: 'var(--ig-text)' }}>
          <Navbar />
          <div className={user ? "ig-main-content" : ""}>
            <Routes>
              <Route path="/login" element={!user ? <Login /> : <Navigate to="/" />} />
              <Route path="/register" element={!user ? <Register /> : <Navigate to="/" />} />
              <Route path="/forgot-password" element={!user ? <ForgotPassword /> : <Navigate to="/" />} />
              <Route path="/reset-password" element={!user ? <ResetPassword /> : <Navigate to="/" />} />
              <Route path="/" element={user ? <Home /> : <Navigate to="/login" />} />
              <Route path="/search" element={user ? <Search /> : <Navigate to="/login" />} />
              <Route path="/create-post" element={user ? <CreatePost /> : <Navigate to="/login" />} />
              <Route path="/trending" element={user ? <Trending /> : <Navigate to="/login" />} />
              <Route path="/notifications" element={user ? <Notifications /> : <Navigate to="/login" />} />
              <Route path="/profile/:username" element={user ? <Profile /> : <Navigate to="/login" />} />
              <Route path="/profile" element={user ? <Profile /> : <Navigate to="/login" />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </div>
        </div>
      </Router>
    </ThemeProvider>
  );
}

export default App;
