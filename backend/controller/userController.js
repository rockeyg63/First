import { catchAsyncErrors } from "../middlewares/catchAsyncErrors.js";
import { User } from "../models/userSchema.js";
import ErrorHandler from "../middlewares/error.js";
import { generateToken } from "../utils/jwtToken.js";
import crypto from "crypto";
import cloudinary from "cloudinary";
import { verifyGoogleIdToken } from "../utils/googleAuth.js";
import { securityLogger } from '../utils/logger.js'; // removed unused logger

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

  const isRegistered = await User.findOne({ email });
  if (isRegistered) {
    return next(new ErrorHandler("User already Registered!", 400));
  }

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
  generateToken(user, "User Registered!", 200, res);
});

export const login = catchAsyncErrors(async (req, res, next) => {
// Normalize and sanitize inputs safely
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
  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    return next(new ErrorHandler("Invalid Email Or Password!", 400));
  }

  const isPasswordMatch = await user.comparePassword(password);
  if (!isPasswordMatch) {
    return next(new ErrorHandler("Invalid Email Or Password!", 400));
  }
  if (role !== user.role) {
    return next(new ErrorHandler(`User Not Found With This Role!`, 400));
  }
  
  securityLogger.info(`Login successful`, { userId: user._id, email, role });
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
    return next(new ErrorHandler("Admin With This Email Already Exists!", 400));
  }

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
    message: "New Admin Registered",
    admin,
  });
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
  // Return only public fields
  const doctors = await User.find({ role: "Doctor" })
    .select("firstName lastName doctorDepartment docAvatar");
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
  securityLogger.info(`Admin logged out`, { userId: req.user._id });
  
  res
    .status(201)
    .cookie("adminToken", "", {
      httpOnly: true,
      expires: new Date(Date.now()),
    })
    .json({
      success: true,
      message: "Admin Logged Out Successfully.",
    });
});

// Logout function for frontend patient
export const logoutPatient = catchAsyncErrors(async (req, res, next) => {
  securityLogger.info(`Patient logged out`, { userId: req.user._id });
  
  res
    .status(201)
    .cookie("patientToken", "", {
      httpOnly: true,
      expires: new Date(Date.now()),
    })
    .json({
      success: true,
      message: "Patient Logged Out Successfully.",
    });
});

export const googleLogin = catchAsyncErrors(async (req, res, next) => {
  const { idToken, role = "Patient" } = req.body;
  if (!idToken) {
    return next(new ErrorHandler("Google ID token is required!", 400));
  }

  let profile;
  try {
    profile = await verifyGoogleIdToken(idToken);
  } catch {
    return next(new ErrorHandler("Invalid Google token!", 401));
  }

  if (!profile.emailVerified) {
    return next(new ErrorHandler("Google email is not verified!", 403));
  }

  // Find existing user by email
  let user = await User.findOne({ email: profile.email }).select("+password");

  // Auto-create a Patient on first Google login
  if (!user) {
    if (role !== "Patient") {
      return next(new ErrorHandler("Only Patients can sign up via Google.", 403));
    }

    // Ensure name validation passes (minLength: 3)
    const safeFirstName =
      profile.firstName && profile.firstName.length >= 3 ? profile.firstName : "Google";
    const safeLastName =
      profile.lastName && profile.lastName.length >= 3 ? profile.lastName : "User";

    // Optional: upload Google avatar to Cloudinary (fallback to direct URL)
    let avatar = {};
    if (profile.picture) {
      try {
        const upload = await cloudinary.v2.uploader.upload(profile.picture, {
          folder: "hospital/users",
          public_id: `google_${profile.sub}`,
          overwrite: true,
        });
        avatar = { public_id: upload.public_id, url: upload.secure_url };
      } catch {
        avatar = { url: profile.picture };
      }
    }

    const randomPassword = crypto.randomBytes(24).toString("hex");

    try {
      user = await User.create({
        firstName: safeFirstName,
        lastName: safeLastName,
        email: profile.email,
        password: randomPassword,
        role: "Patient",
        avatar,
        fromGoogle: true,
        provider: "google",
        providerId: profile.sub,
        emailVerified: true,
        profileCompleted: false, // allows missing phone/nic/dob/gender
      });
    } catch (err) {
      return next(
        new ErrorHandler(
          "Auto-creation failed. Please try again or register manually.",
          409
        )
      );
    }
  } else {
    if (role && role !== user.role) {
      return next(new ErrorHandler(`${user.role} not authorized for this resource!`, 403));
    }
  }

  // Issue your existing app JWT cookie and include completion flag
  const needsProfileCompletion = !user.profileCompleted;
  generateToken(user, needsProfileCompletion ? "Login Successful. Please complete your profile." : "Login Successfully!", user.isNew ? 201 : 200, res);

  res.status(user.isNew ? 201 : 200).json({
    success: true,
    message: user.isNew ? "User Registered via Google!" : "Login Successfully!",
    user,
  });
});
