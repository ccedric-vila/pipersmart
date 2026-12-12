import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import { normalizeEmail } from './authValidation';

const authApi = axios.create({
  baseURL: `${BACKEND_URL}/api/v1/users`,
  timeout: 15000,
});

export const login = (email, password) => {
  return authApi.post('/login', {
    email: normalizeEmail(email),
    password,
  });
};

export const register = ({ name, email, password, role }) => {
  return authApi.post('/register', {
    name: name.trim(),
    email: normalizeEmail(email),
    password,
    role,
  });
};

export const requestPasswordReset = (email) => {
  return authApi.post('/forgot-password', {
    email: normalizeEmail(email),
  });
};

export const resetPassword = (token, password) => {
  return authApi.put(`/reset-password/${encodeURIComponent(token)}`, {
    password,
  });
};
