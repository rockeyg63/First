import { catchAsyncErrors } from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/error.js";
import { Appointment } from "../models/appointmentSchema.js";
import { User } from "../models/userSchema.js";
import mongoose from "mongoose";
import { sanitizeInput } from "../utils/sanitizer.js"; // We'll create this utility

// Helper function to validate MongoDB ObjectId
const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

export const postAppointment = catchAsyncErrors(async (req, res, next) => {
  const {
    firstName,
    lastName,
    email,
    phone,
    nic,
    dob,
    gender,
    appointment_date,
    department,
    doctor_firstName,
    doctor_lastName,
    hasVisited,
    address,
  } = req.body;
  
  // Input validation
  if (
    !firstName ||
    !lastName ||
    !email ||
    !phone ||
    !nic ||
    !dob ||
    !gender ||
    !appointment_date ||
    !department ||
    !doctor_firstName ||
    !doctor_lastName ||
    !address
  ) {
    return next(new ErrorHandler("Please Fill Full Form!", 400));
  }
  
  // Email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return next(new ErrorHandler("Invalid email format", 400));
  }
  
  // Phone validation
  const phoneRegex = /^\d{10}$/;
  if (!phoneRegex.test(phone)) {
    return next(new ErrorHandler("Phone must be 10 digits", 400));
  }
  
  // NIC validation - assuming a specific format, adjust as needed
  if (nic.length < 5) {
    return next(new ErrorHandler("Invalid NIC format", 400));
  }

  // Sanitize input fields that might contain HTML
  const sanitizedFirstName = sanitizeInput(firstName);
  const sanitizedLastName = sanitizeInput(lastName);
  const sanitizedAddress = sanitizeInput(address);
  
  const isConflict = await User.find({
    firstName: doctor_firstName,
    lastName: doctor_lastName,
    role: "Doctor",
    doctorDepartment: department,
  });
  
  if (isConflict.length === 0) {
    return next(new ErrorHandler("Doctor not found", 404));
  }

  if (isConflict.length > 1) {
    return next(
      new ErrorHandler(
        "Doctors Conflict! Please Contact Through Email Or Phone!",
        400
      )
    );
  }
  
  const doctorId = isConflict[0]._id;
  const patientId = req.user._id;
  
  const appointment = await Appointment.create({
    firstName: sanitizedFirstName,
    lastName: sanitizedLastName,
    email,
    phone,
    nic,
    dob,
    gender,
    appointment_date,
    department,
    doctor: {
      firstName: doctor_firstName,
      lastName: doctor_lastName,
    },
    hasVisited,
    address: sanitizedAddress,
    doctorId,
    patientId,
  });
  
  // Return only necessary information
  const safeAppointment = {
    id: appointment._id,
    appointmentDate: appointment.appointment_date,
    department: appointment.department,
    status: appointment.status
  };
  
  res.status(200).json({
    success: true,
    appointment: safeAppointment,
    message: "Appointment Send!",
  });
});

export const getAllAppointments = catchAsyncErrors(async (req, res, next) => {
  const appointments = await Appointment.find();
  
  // Filter out sensitive data before sending response
  const safeAppointments = appointments.map(appointment => ({
    id: appointment._id,
    firstName: appointment.firstName,
    lastName: appointment.lastName,
    email: appointment.email,
    phone: appointment.phone,
    appointment_date: appointment.appointment_date,
    department: appointment.department,
    doctor: appointment.doctor,
    status: appointment.status,
    hasVisited: appointment.hasVisited,
    createdAt: appointment.createdAt
  }));
  
  res.status(200).json({
    success: true,
    appointments: safeAppointments,
  });
});

export const updateAppointmentStatus = catchAsyncErrors(
  async (req, res, next) => {
    const { id } = req.params;
    
    // Validate MongoDB ObjectId
    if (!isValidObjectId(id)) {
      return next(new ErrorHandler("Invalid appointment ID format", 400));
    }
    
    // Validate status values
    const allowedStatuses = ['pending', 'confirmed', 'completed', 'cancelled'];
    if (req.body.status && !allowedStatuses.includes(req.body.status)) {
      return next(new ErrorHandler("Invalid status value", 400));
    }
    
    let appointment = await Appointment.findById(id);
    if (!appointment) {
      return next(new ErrorHandler("Appointment not found!", 404));
    }
    
    appointment = await Appointment.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true,
      useFindAndModify: false,
    });
    
    res.status(200).json({
      success: true,
      message: "Appointment Status Updated!",
    });
  }
);

export const deleteAppointment = catchAsyncErrors(async (req, res, next) => {
  const { id } = req.params;
  
  // Validate MongoDB ObjectId
  if (!isValidObjectId(id)) {
    return next(new ErrorHandler("Invalid appointment ID format", 400));
  }
  
  const appointment = await Appointment.findById(id);
  if (!appointment) {
    return next(new ErrorHandler("Appointment Not Found!", 404));
  }
  
  await appointment.deleteOne();
  
  res.status(200).json({
    success: true,
    message: "Appointment Deleted!",
  });
});
