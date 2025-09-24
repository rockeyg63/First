import { catchAsyncErrors } from "../middlewares/catchAsyncErrors.js";
import { User } from "../models/userSchema.js";
import ErrorHandler from "../middlewares/error.js";
import { generateToken } from "../utils/jwtToken.js";
import cloudinary from "cloudinary";
import bcrypt from "bcrypt";

export const patientRegister = catchAsyncErrors(async (req, res, next) => {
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

  // timimg attack prevention
  const startTime = Date.now();

  const isRegistered = await User.findOne({ email });
  if (isRegistered) {
    // do not reveal that email exist already
    // simulate the reg. process timing instead
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // don't indicate email already exists
    return res.status(200).json({
      success: true,
      message: "Registration successful! Please check your email for verification instructions.",
    });
  }

  try {
    const user = await User.create({
      firstName,
      lastName,
      email,
      phone,
      nic,
      dob,
      gender,
      password,
      role: "Patient",
    });

    // adding minimum response time to prevent timing attacks
    const elapsedTime = Date.now() - startTime;
    const minResponseTime = 1000; // 1 sec minimum
    if (elapsedTime < minResponseTime) {
      await new Promise(resolve => setTimeout(resolve, minResponseTime - elapsedTime));
    }

    generateToken(user, "User Registered Successfully!", 200, res);
  } catch (error) {

    // handling duplicate key errors or other validation errors
    if (error.code === 11000) {
      // duplicate key error - but not revealing which field
      return res.status(200).json({
        success: true,
        message: "Registration successful! Please check your email for verification instructions.",
      });
    }
    return next(new ErrorHandler("Registration failed. Please try again.", 400));
  }
});

export const login = catchAsyncErrors(async (req, res, next) => {
  const { email, password, confirmPassword, role } = req.body;
  if (!email || !password || !confirmPassword || !role) {
    return next(new ErrorHandler("Please Fill Full Form!", 400));
  }
  if (password !== confirmPassword) {
    return next(
      new ErrorHandler("Password & Confirm Password Do Not Match!", 400)
    );
  }

  // simuleting timing to prevent timing attacks
  const startTime = Date.now();
  
  // find user and include failed login attempts
  const user = await User.findOne({ email }).select("+password +failedLoginAttempts +accountLockUntil");
  
  // will always do password comparing to prevent timing attacks
  let isPasswordMatch = false;
  if (user) {
    isPasswordMatch = await user.comparePassword(password);
  } else {
    // do a test hash comparison to keep consistent timing
    await bcrypt.compare(password, '$2b$10$dummy.hash.to.prevent.timing.attacks');
  }

  // general error message to prevent user enumeration
  const genericError = "Invalid credentials. Please check your email and password.";

  // Check if user exists and account is not locked
  if (!user) {
    return next(new ErrorHandler(genericError, 400));
  }

  // check if account is locked
  if (user.isLocked) {
    await user.incFailedLoginAttempts();
    return next(new ErrorHandler("Account temporarily locked due to too many failed login attempts. Please try again later.", 423));
  }

  // check password
  if (!isPasswordMatch) {
    await user.incFailedLoginAttempts();
    return next(new ErrorHandler(genericError, 400));
  }

  // check users role-- not revealing specific role info
  if (role !== user.role) {
    await user.incFailedLoginAttempts();
    return next(new ErrorHandler(genericError, 400));
  }

  // successful login--so reset failed tries
  if (user.failedLoginAttempts > 0) {
    await user.resetFailedLoginAttempts();
  }

  // add min response time to prevent timing attacks
  const elapsedTime = Date.now() - startTime;
  const minResponseTime = 1000; // 1 second minimum
  if (elapsedTime < minResponseTime) {
    await new Promise(resolve => setTimeout(resolve, minResponseTime - elapsedTime));
  }

  generateToken(user, "Login Successfully!", 201, res);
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

  const isRegistered = await User.findOne({ email });
  if (isRegistered) {
    // don't let them know email exists already
    return next(new ErrorHandler("Admin registration failed. Please try again with different details.", 400));
  }

  try {
    const admin = await User.create({
      firstName,
      lastName,
      email,
      phone,
      nic,
      dob,
      gender,
      password,
      role: "Admin",
    });
    res.status(200).json({
      success: true,
      message: "New Admin Registered Successfully",
      admin,
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(new ErrorHandler("Admin registration failed. Please try again with different details.", 400));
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
    !doctorDepartment ||
    !docAvatar
  ) {
    return next(new ErrorHandler("Please Fill Full Form!", 400));
  }
  const isRegistered = await User.findOne({ email });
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
  const doctor = await User.create({
    firstName,
    lastName,
    email,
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
  res.status(200).json({
    success: true,
    message: "New Doctor Registered",
    doctor,
  });
});

export const getAllDoctors = catchAsyncErrors(async (req, res, next) => {
  const doctors = await User.find({ role: "Doctor" });
  res.status(200).json({
    success: true,
    doctors,
  });
});

export const getUserDetails = catchAsyncErrors(async (req, res, next) => {
  const user = req.user;
  res.status(200).json({
    success: true,
    user,
  });
});

// Logout function for dashboard admin
export const logoutAdmin = catchAsyncErrors(async (req, res, next) => {
  const isProduction = process.env.NODE_ENV === 'production';
  
  res
    .status(200)
    .cookie("adminToken", "", {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      expires: new Date(Date.now()),
    })
    .json({
      success: true,
      message: "Admin Logged Out Successfully.",
    });
});

// Logout function for frontend patient
export const logoutPatient = catchAsyncErrors(async (req, res, next) => {
  const isProduction = process.env.NODE_ENV === 'production';
  
  res
    .status(200)
    .cookie("patientToken", "", {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      expires: new Date(Date.now()),
    })
    .json({
      success: true,
      message: "Patient Logged Out Successfully.",
    });
});
