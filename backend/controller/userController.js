import { catchAsyncErrors } from "../middlewares/catchAsyncErrors.js";
import { User } from "../models/userSchema.js";
import ErrorHandler from "../middlewares/error.js";
import { generateToken } from "../utils/jwtToken.js";
import crypto from "crypto";
import cloudinary from "cloudinary";
import bcrypt from "bcrypt";
import { verifyGoogleIdToken } from "../utils/googleAuth.js";
import { securityLogger } from '../utils/logger.js';

export const patientRegister = catchAsyncErrors(async (req, res, next) => {
  const firstName = String(req.body.firstName ?? "");
  const lastName = String(req.body.lastName ?? "");
  const email = String(req.body.email ?? "");
  const phone = String(req.body.phone ?? "");
  const nic = String(req.body.nic ?? "");
  const dob = req.body.dob;
  const gender = String(req.body.gender ?? "");
  const password = String(req.body.password ?? "");
  
  if (
    !firstName ||
    !lastName ||
    !email ||
    !phone ||
    !nic ||
    !dob ||
    !gender ||
    !password
  ) {
    return next(new ErrorHandler("Please Fill Full Form!", 400));
  }

  //  FIX: Normalize email to prevent case-sensitive duplicates
  const normalizedEmail = String(email).trim().toLowerCase();

  // Timing attack prevention
  const startTime = Date.now();

  //  FIX: Check with normalized email
  const isRegistered = await User.findOne({ email: normalizedEmail });

  if (isRegistered) {
    // Add minimum response time to prevent timing attacks
    const elapsedTime = Date.now() - startTime;
    const minResponseTime = 1000;
    if (elapsedTime < minResponseTime) {
      await new Promise(resolve => setTimeout(resolve, minResponseTime - elapsedTime));
    }
    
    //  FIX: Return proper error instead of fake success
    return next(new ErrorHandler("User already registered with this email!", 400));
  }

  try {
    const user = await User.create({
      firstName,
      lastName,
      email: normalizedEmail, // Store normalized email
      phone,
      nic,
      dob,
      gender,
      password,
      role: "Patient",
    });

    // Adding minimum response time to prevent timing attacks
    const elapsedTime = Date.now() - startTime;
    const minResponseTime = 1000;
    if (elapsedTime < minResponseTime) {
      await new Promise(resolve => setTimeout(resolve, minResponseTime - elapsedTime));
    }

    //  This generateToken now sends sanitized user without password
    generateToken(user, "User Registered Successfully!", 200, res);
  } catch (error) {
    // Handling duplicate key errors
    if (error.code === 11000) {
      return next(new ErrorHandler("User already registered with this email!", 400));
    }
    return next(new ErrorHandler("Registration failed. Please try again.", 400));
  }
});

export const login = catchAsyncErrors(async (req, res, next) => {
  //  Normalize email from the start
  const email = String(req.body.email ?? "").trim().toLowerCase();
  const password = String(req.body.password ?? "").trim();
  const confirmPassword = String(req.body.confirmPassword ?? "").trim();
  const role = String(req.body.role ?? "").trim();

  // Log login attempt (redacting sensitive info)
  securityLogger.info(`Login attempt`, {
    email,
    role,
    ip: req.ip || req.headers["x-forwarded-for"],
  });

  // Validate inputs
  if (!email || !password || !confirmPassword || !role) {
    securityLogger.warn(`Login failed: Incomplete form`, { email, role });
    return next(new ErrorHandler("Please Fill Full Form!", 400));
  }

  if (password !== confirmPassword) {
    return next(
      new ErrorHandler("Password & Confirm Password Do Not Match!", 400)
    );
  }

  // Simulating timing to prevent timing attacks
  const startTime = Date.now();
  
  // Find user with normalized email
  const user = await User.findOne({ email }).select("+password +failedLoginAttempts +accountLockUntil");
  
  // Will always do password comparing to prevent timing attacks
  let isPasswordMatch = false;
  if (user) {
    isPasswordMatch = await user.comparePassword(password);
  } else {
    // Do a test hash comparison to keep consistent timing
    await bcrypt.compare(password, '$2b$10$dummy.hash.to.prevent.timing.attacks');
  }

  // General error message to prevent user enumeration
  const genericError = "Invalid credentials. Please check your email and password.";

  // Check if user exists and account is not locked
  if (!user) {
    // Add minimum response time
    const elapsedTime = Date.now() - startTime;
    const minResponseTime = 1000;
    if (elapsedTime < minResponseTime) {
      await new Promise(resolve => setTimeout(resolve, minResponseTime - elapsedTime));
    }
    return next(new ErrorHandler(genericError, 400));
  }

  // Check if account is locked
  if (user.isLocked) {
    await user.incFailedLoginAttempts();
    return next(new ErrorHandler("Account temporarily locked due to too many failed login attempts. Please try again later.", 423));
  }

  // Check password
  if (!isPasswordMatch) {
    await user.incFailedLoginAttempts();
    // Add minimum response time
    const elapsedTime = Date.now() - startTime;
    const minResponseTime = 1000;
    if (elapsedTime < minResponseTime) {
      await new Promise(resolve => setTimeout(resolve, minResponseTime - elapsedTime));
    }
    return next(new ErrorHandler(genericError, 400));
  }

  // Check user's role
  if (role !== user.role) {
    await user.incFailedLoginAttempts();
    return next(new ErrorHandler(genericError, 400));
  }

  // Successful login - reset failed attempts
  if (user.failedLoginAttempts > 0) {
    await user.resetFailedLoginAttempts();
  }

  // Add min response time to prevent timing attacks
  const elapsedTime = Date.now() - startTime;
  const minResponseTime = 1000;
  if (elapsedTime < minResponseTime) {
    await new Promise(resolve => setTimeout(resolve, minResponseTime - elapsedTime));
  }

  securityLogger.info(`Login successful`, { userId: user._id, email, role });
  
  //  This now sends sanitized user without password
  generateToken(user, "Login Successfully!", 200, res);
});

export const addNewAdmin = catchAsyncErrors(async (req, res, next) => {
  const { firstName, lastName, email, phone, nic, dob, gender, password } =
    req.body;
  
  if (
    !firstName ||
    !lastName ||
    !email ||
    !phone ||
    !nic ||
    !dob ||
    !gender ||
    !password
  ) {
    return next(new ErrorHandler("Please Fill Full Form!", 400));
  }

  //  Normalize email
  const normalizedEmail = String(email).trim().toLowerCase();

  const isRegistered = await User.findOne({ email: normalizedEmail });
  if (isRegistered) {
    return next(new ErrorHandler("Admin With This Email Already Exists!", 400));
  }

  try {
    const admin = await User.create({
      firstName,
      lastName,
      email: normalizedEmail, //  Use normalized email
      phone,
      nic,
      dob,
      gender,
      password,
      role: "Admin",
    });
    
    //  Remove password from response
    const adminSafe = admin.toObject();
    delete adminSafe.password;
    delete adminSafe.__v;
    
    res.status(200).json({
      success: true,
      message: "New Admin Registered Successfully",
      admin: adminSafe,
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(new ErrorHandler("Admin With This Email Already Exists!", 400));
    }
    return next(new ErrorHandler("Admin registration failed. Please try again.", 400));
  }
});

export const addNewDoctor = catchAsyncErrors(async (req, res, next) => {
  if (!req.files || Object.keys(req.files).length === 0) {
    return next(new ErrorHandler("Doctor Avatar Required!", 400));
  }
  
  const { docAvatar } = req.files;
  const allowedFormats = ["image/png", "image/jpeg", "image/webp"];
  
  if (!allowedFormats.includes(docAvatar.mimetype)) {
    return next(new ErrorHandler("File Format Not Supported!", 400));
  }
  
  const {
    firstName,
    lastName,
    email,
    phone,
    nic,
    dob,
    gender,
    password,
    doctorDepartment,
  } = req.body;
  
  if (
    !firstName ||
    !lastName ||
    !email ||
    !phone ||
    !nic ||
    !dob ||
    !gender ||
    !password ||
    !doctorDepartment
  ) {
    return next(new ErrorHandler("Please Fill Full Form!", 400));
  }

  // Normalize email
  const normalizedEmail = String(email).trim().toLowerCase();

  const isRegistered = await User.findOne({ email: normalizedEmail });
  if (isRegistered) {
    return next(
      new ErrorHandler("Doctor With This Email Already Exists!", 400)
    );
  }
  
  const cloudinaryResponse = await cloudinary.uploader.upload(
    docAvatar.tempFilePath
  );
  
  if (!cloudinaryResponse || cloudinaryResponse.error) {
    console.error(
      "Cloudinary Error:",
      cloudinaryResponse.error || "Unknown Cloudinary error"
    );
    return next(
      new ErrorHandler("Failed To Upload Doctor Avatar To Cloudinary", 500)
    );
  }
  
  try {
    const doctor = await User.create({
      firstName,
      lastName,
      email: normalizedEmail, //  Use normalized email
      phone,
      nic,
      dob,
      gender,
      password,
      role: "Doctor",
      doctorDepartment,
      docAvatar: {
        public_id: cloudinaryResponse.public_id,
        url: cloudinaryResponse.secure_url,
      },
    });
    
    // Remove password from response
    const doctorSafe = doctor.toObject();
    delete doctorSafe.password;
    delete doctorSafe.__v;
    
    res.status(200).json({
      success: true,
      message: "New Doctor Registered",
      doctor: doctorSafe,
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(new ErrorHandler("Doctor With This Email Already Exists!", 400));
    }
    return next(new ErrorHandler("Doctor registration failed. Please try again.", 400));
  }
});

export const getAllDoctors = catchAsyncErrors(async (req, res, next) => {
  //  Exclude password and sensitive fields
  const doctors = await User.find({ role: "Doctor" })
    .select("-password -__v -failedLoginAttempts -accountLockUntil");
  
  res.status(200).json({
    success: true,
    doctors,
  });
});

export const getUserDetails = catchAsyncErrors(async (req, res, next) => {
  //  Fetch user without password
  const user = await User.findById(req.user.id)
    .select("-password -__v -failedLoginAttempts -accountLockUntil");
  
  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }
  
  res.status(200).json({
    success: true,
    user,
  });
});

// Logout function for dashboard admin
export const logoutAdmin = catchAsyncErrors(async (req, res, next) => {
  const isProduction = process.env.NODE_ENV === 'production';
  
  securityLogger.info(`Admin logged out`, { userId: req.user._id });
  
  res
    .status(200)
    .cookie("adminToken", "", {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      expires: new Date(Date.now()),
    })
    .json({ success: true, message: "Admin Logged Out Successfully." });
});

// Logout function for frontend patient
export const logoutPatient = catchAsyncErrors(async (req, res, next) => {
  const isProduction = process.env.NODE_ENV === 'production';
  
  securityLogger.info(`Patient logged out`, { userId: req.user._id });
  
  res
    .status(200)
    .cookie("patientToken", "", {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      expires: new Date(Date.now()),
    })
    .json({ success: true, message: "Patient Logged Out Successfully." });
});

export const googleLogin = catchAsyncErrors(async (req, res, next) => {
  const { idToken, role = "Patient" } = req.body;
  
  if (!idToken) {
    return next(new ErrorHandler("Google ID token is required!", 400));
  }

  // Verify Google ID token
  let profile;
  try {
    profile = await verifyGoogleIdToken(idToken);
  } catch (error) {
    return next(new ErrorHandler("Invalid Google token!", 401));
  }

  if (!profile.emailVerified) {
    return next(new ErrorHandler("Google email is not verified!", 403));
  }

  // Normalize Google email too
  const normalizedEmail = String(profile.email).trim().toLowerCase();

  // Find existing user by normalized email
  let user = await User.findOne({ email: normalizedEmail }).select("+password");
  let isNewUser = false;

  // Auto-create a Patient on first Google login
  if (!user) {
    if (role !== "Patient") {
      return next(
        new ErrorHandler("Only Patients can sign up via Google.", 403)
      );
    }

    // Ensure name validation passes (minLength: 3)
    const safeFirstName =
      profile.firstName && profile.firstName.length >= 3
        ? profile.firstName
        : "Google";
    const safeLastName =
      profile.lastName && profile.lastName.length >= 3
        ? profile.lastName
        : "User";

    // Optional: upload Google avatar to Cloudinary
    let avatar = {};
    if (profile.picture) {
      try {
        const upload = await cloudinary.v2.uploader.upload(profile.picture, {
          folder: "hospital/users",
          public_id: `google_${profile.sub}`,
          overwrite: true,
        });
        avatar = { public_id: upload.public_id, url: upload.secure_url };
      } catch (err) {
        avatar = { url: profile.picture };
      }
    }

    // Generate a secure random password
    const randomPassword = crypto.randomBytes(24).toString("hex");

    try {
      user = await User.create({
        firstName: safeFirstName,
        lastName: safeLastName,
        email: normalizedEmail, // Use normalized email
        password: randomPassword,
        role: "Patient",
        avatar,
        fromGoogle: true,
        provider: "google",
        providerId: profile.sub,
        emailVerified: true,
        profileCompleted: false,
      });
      isNewUser = true;
    } catch (err) {
      if (err.code === 11000) {
        return next(new ErrorHandler("User already exists with this email!", 409));
      }
      return next(
        new ErrorHandler(
          "Auto-creation failed. Please try again or register manually.",
          409
        )
      );
    }
  } else {
    // Existing user - verify role matches
    if (role && role !== user.role) {
      return next(
        new ErrorHandler(
          `${user.role} not authorized for this resource!`,
          403
        )
      );
    }

    // Update OAuth metadata if not set
    if (!user.fromGoogle) {
      user.fromGoogle = true;
      user.provider = "google";
      user.providerId = profile.sub;
      user.emailVerified = true;
      await user.save();
    }
  }

  // Determine message based on profile completion status
  let message;
  if (isNewUser) {
    message = "User Registered via Google! Please complete your profile.";
  } else if (!user.profileCompleted) {
    message = "Login Successful. Please complete your profile.";
  } else {
    message = "Login Successfully!";
  }

  const statusCode = isNewUser ? 201 : 200;
  
  // This now sends sanitized user without password
  generateToken(user, message, statusCode, res);
});