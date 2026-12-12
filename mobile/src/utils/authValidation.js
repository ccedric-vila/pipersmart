export const normalizeEmail = (email) => email.trim().toLowerCase();

export const validateEmail = (email) => {
  const normalizedEmail = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
};

export const validatePassword = (password) => {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[a-z]/.test(password)) return 'Password must include a lowercase letter';
  if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter';
  if (!/[0-9]/.test(password)) return 'Password must include a number';
  if (!/[^a-zA-Z0-9]/.test(password)) return 'Password must include a special character';
  return null;
};

export const getPasswordStrength = (password) => {
  return [
    password.length >= 8,
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length;
};

export const getRegistrationFieldError = (field, value, values = {}) => {
  switch (field) {
    case 'name':
      if (!value.trim()) return 'Name is required';
      if (value.trim().length < 2) return 'Name must be at least 2 characters';
      if (value.trim().length > 30) return 'Name must be 30 characters or fewer';
      return null;
    case 'email':
      if (!value.trim()) return 'Email is required';
      return validateEmail(value) ? null : 'Invalid email format';
    case 'password':
      return value ? validatePassword(value) : 'Password is required';
    case 'confirmPassword':
      if (!value) return 'Confirm password is required';
      return value === values.password ? null : 'Passwords do not match';
    case 'role':
      return value ? null : 'Choose whether you are registering as a farmer or buyer';
    default:
      return null;
  }
};

export const validateRegistration = (values) => {
  return ['name', 'email', 'password', 'confirmPassword', 'role'].reduce((errors, field) => {
    const error = getRegistrationFieldError(field, values[field], values);
    if (error) errors[field] = error;
    return errors;
  }, {});
};

export const getAuthErrorMessage = (error, fallback) => {
  const responseData = error.response?.data;
  return responseData?.message || responseData?.error || fallback;
};
