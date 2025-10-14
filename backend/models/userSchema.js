import mongoose from "mongoose";
import validator from "validator";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: [true, "First Name Is Required!"],
    minLength: [3, "First Name Must Contain At Least 3 Characters!"],
  },
  lastName: {
    type: String,
    required: [true, "Last Name Is Required!"],
    minLength: [3, "Last Name Must Contain At Least 3 Characters!"],
  },
  email: {
    type: String,
    required: [true, "Email Is Required!"],
    validate: [validator.isEmail, "Provide A Valid Email!"],
    unique: true,
    lowercase: true,
    trim: true,
  },
  phone: {
    type: String,
    required: [
      function () {
        return !(this.fromGoogle && !this.profileCompleted);
      },
      "Phone Is Required!",
    ],
    minLength: [11, "Phone Number Must Contain Exact 11 Digits!"],
    maxLength: [11, "Phone Number Must Contain Exact 11 Digits!"],
  },
  nic: {
    type: String,
    required: [
      function () {
        return !(this.fromGoogle && !this.profileCompleted);
      },
      "NIC Is Required!",
    ],
    minLength: [13, "NIC Must Contain Only 13 Digits!"],
    maxLength: [13, "NIC Must Contain Only 13 Digits!"],
  },
  dob: {
    type: Date,
    required: [
      function () {
        return !(this.fromGoogle && !this.profileCompleted);
      },
      "DOB Is Required!",
    ],
  },
  gender: {
    type: String,
    required: [
      function () {
        return !(this.fromGoogle && !this.profileCompleted);
      },
      "Gender Is Required!",
    ],
    enum: ["Male", "Female"],
  },
  password: {
    type: String,
    required: [true, "Password Is Required!"],
    minLength: [8, "Password Must Contain At Least 8 Characters!"],
    select: false,
  },
  role: {
    type: String,
    required: [true, "User Role Required!"],
    enum: ["Patient", "Doctor", "Admin"],
  },
  doctorDepartment:{
    type: String,
  },
  docAvatar: {
    public_id: String,
    url: String,
  },

  // acc. lockout fields for brute force protection
  failedLoginAttempts: {
    type: Number,
    default: 0,
  },
  accountLockUntil: {
    type: Date,
  },
  // New optional avatar for patients/general users
  avatar: {
    public_id: String,
    url: String,
  },
  // Provider metadata and profile state
  fromGoogle: { type: Boolean, default: false },
  provider: { type: String, enum: ["google"], default: undefined },
  providerId: { type: String },
  emailVerified: { type: Boolean, default: false },
  profileCompleted: { type: Boolean, default: false },
});

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// consts for acc lockout
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME = 2 * 60 * 60 * 1000; // 2 hours in milliseconds

// virtual property to check if account is locked
userSchema.virtual("isLocked").get(function () {
  return !!(this.accountLockUntil && this.accountLockUntil > Date.now());
});

// Methd to handle failed login attempts
userSchema.methods.incFailedLoginAttempts = function () {
  // Check if prev lock has expired
  if (this.accountLockUntil && this.accountLockUntil < Date.now()) {
    return this.updateOne({
      $unset: {
        failedLoginAttempts: 1,
        accountLockUntil: 1,
      },
    });
  }

  const updates = { $inc: { failedLoginAttempts: 1 } };

  // Lock acc if max attempts reached
  if (this.failedLoginAttempts + 1 >= MAX_LOGIN_ATTEMPTS && !this.isLocked) {
    updates.$set = {
      accountLockUntil: Date.now() + LOCK_TIME,
    };
  }

  return this.updateOne(updates);
};

// Methd to reset failed login attempts on successful login
userSchema.methods.resetFailedLoginAttempts = function () {
  return this.updateOne({
    $unset: {
      failedLoginAttempts: 1,
      accountLockUntil: 1,
    },
  });
};

userSchema.methods.generateJsonWebToken = function () {
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET_KEY, {
    expiresIn: process.env.JWT_EXPIRES,
  });
};

export const User = mongoose.model("User", userSchema);
