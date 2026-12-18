const mongoose = require('mongoose');
const validator = require('validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Please enter your name'],
        maxLength: [30, 'Your name cannot exceed 30 characters']
    },
    email: {
        type: String,
        required: [true, 'Please enter your email'],
        unique: true,
        validate: [validator.isEmail, 'Please enter a valid email address']
    },
    password: {
        type: String,
        required: [true, 'Please enter your password'],
        minlength: [6, 'Your password must be longer than 6 characters'],
        select: false
    },
    avatar: {
        public_id: {
            type: String,
            default: "",
        },
        url: {
            type: String,
            default: "https://res.cloudinary.com/demo/image/upload/v1690000000/default-avatar.png",
        }
    },
    contact: {
        type: String,
        default: "",
        validate: {
            validator: function (v) {
                return !v || /^(\+?\d{10,15})$/.test(v); // only validate if not empty
            },
            message: 'Please enter a valid contact number'
        }
    },
    address: {
        region: {
            type: String,
            default: ""
        },
        regionCode: {
            type: String,
            default: ""
        },
        province: {
            type: String,
            default: ""
        },
        provinceCode: {
            type: String,
            default: ""
        },
        city: {
            type: String,
            default: ""
        },
        cityCode: {
            type: String,
            default: ""
        },
        barangay: {
            type: String,
            default: ""
        },
        barangayCode: {
            type: String,
            default: ""
        },
        street: {
            type: String,
            default: ""
        },
        zipcode: {
            type: String,
            default: "",
            validate: {
                validator: function (v) {
                    return !v || /^[0-9]{4}$/.test(v); // only validate if not empty
                },
                message: 'Please enter a valid 4-digit zipcode'
            }
        }
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    isDeleted: {
        type: Boolean,
        default: false,
    },
    isVerified: {
        type: Boolean,
        default: false,
    },
    // ADDED: Firebase Authentication Fields
    firebaseUID: {
        type: String,
        default: null
    },

    authProvider: {
        type: String,
        enum: ['local', 'firebase-email', 'google', 'facebook'], // Added 'facebook'
        default: 'local'
    },
    // Keep existing fields for backward compatibility
    emailVerificationToken: String,
    emailVerificationExpire: Date,
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    friends: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }
    ],
    friendRequests: [
        {
            from: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User'
            },
            status: {
                type: String,
                enum: ['pending', 'accepted', 'declined'],
                default: 'pending'
            },
            createdAt: {
                type: Date,
                default: Date.now
            }
        }
    ],
    createdAt: {
        type: Date,
        default: Date.now
    },
    lastOnline: {
        type: Date,
        default: Date.now
    }
});

// Encrypt password before saving user (only for local auth)
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }
    // Only hash password for local authentication, not for Firebase users
    if (this.authProvider === 'local') {
        this.password = await bcrypt.hash(this.password, 10);
    }
    next();
});

// Generate JWT token
userSchema.methods.getJwtToken = function () {
    return jwt.sign({ id: this._id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    });
};

// Compare entered password with hashed password (only for local auth)
userSchema.methods.comparePassword = async function (enteredPassword) {
    if (this.authProvider !== 'local') {
        return false; // Firebase users don't use local password comparison
    }
    return await bcrypt.compare(enteredPassword, this.password);
};

// Generate password reset token
userSchema.methods.getResetPasswordToken = function () {
    const resetToken = crypto.randomBytes(20).toString('hex');
    this.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    this.resetPasswordExpire = Date.now() + 30 * 60 * 1000; // 30 mins
    return resetToken;
};

// Generate email verification token
userSchema.methods.getEmailVerificationToken = function () {
    const verifyToken = crypto.randomBytes(20).toString('hex');
    this.emailVerificationToken = crypto.createHash('sha256').update(verifyToken).digest('hex');
    this.emailVerificationExpire = Date.now() + 30 * 60 * 1000; // 30 mins
    return verifyToken;
};

module.exports = mongoose.model('User', userSchema);