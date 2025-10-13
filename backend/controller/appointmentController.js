import { catchAsyncErrors } from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/error.js";
import { Appointment } from "../models/appointmentSchema.js";
import { User } from "../models/userSchema.js";
import mongoose from "mongoose";
import { sanitizeInput } from "../utils/sanitizer.js";

// Helper function to validate MongoDB ObjectId
const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

export const postAppointment = catchAsyncErrors(async (req, res, next) => {
  const firstName = String(req.body.firstName ?? "");
  const lastName = String(req.body.lastName ?? "");
  const email = String(req.body.email ?? "");
  const phone = String(req.body.phone ?? "");
  const nic = String(req.body.nic ?? "");
  const dob = req.body.dob; // date validated by schema
  const gender = String(req.body.gender ?? "");
  const appointment_date = String(req.body.appointment_date ?? "");
  const department = String(req.body.department ?? "");
  const doctor_firstName = String(req.body.doctor_firstName ?? "");
  const doctor_lastName = String(req.body.doctor_lastName ?? "");
  const hasVisited = Boolean(req.body.hasVisited);
  const address = String(req.body.address ?? "");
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

  // Phone validation: 11 digits (schema requirement)
  const phoneRegex = /^\d{11}$/;
  if (!phoneRegex.test(phone)) {
    return next(new ErrorHandler("Phone must be 11 digits", 400));
  }

  // NIC validation: 13 digits (schema requirement)
  const nicRegex = /^\d{13}$/;
  if (!nicRegex.test(nic)) {
    return next(new ErrorHandler("NIC must be 13 digits", 400));
  }

  // Sanitize input fields that might contain HTML
  const sanitizedFirstName = sanitizeInput(firstName);
  const sanitizedLastName = sanitizeInput(lastName);
  const sanitizedAddress = sanitizeInput(address);
  const sanitizedDoctorFirstName = sanitizeInput(doctor_firstName);
  const sanitizedDoctorLastName = sanitizeInput(doctor_lastName);

  const doctorMatch = await User.findOne({
    firstName: sanitizedDoctorFirstName,
    lastName: sanitizedDoctorLastName,
    role: "Doctor",
    doctorDepartment: department,
  });

  if (!doctorMatch) {
    return next(new ErrorHandler("Doctor not found", 404));
  }

  const doctorId = doctorMatch._id;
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
      firstName: sanitizedDoctorFirstName,
      lastName: sanitizedDoctorLastName,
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
    const { status } = req.body; // ALLOWLIST
    if (!["Pending", "Accepted", "Rejected"].includes(status)) {
      return next(new ErrorHandler("Invalid status value!", 400));
    }
    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return next(new ErrorHandler("Appointment not found!", 404));
    }
    await Appointment.findByIdAndUpdate(
      id,
      { status }, // ONLY update status
      {
        new: true,
        runValidators: true,
        useFindAndModify: false,
      }
    );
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
