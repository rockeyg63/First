import express from "express";
import {
  addNewAdmin,
  addNewDoctor,
  getAllDoctors,
  getUserDetails,
  login,
  logoutAdmin,
  logoutPatient,
  patientRegister,
} from "../controller/userController.js";
import {
  isAdminAuthenticated,
  isPatientAuthenticated,
} from "../middlewares/auth.js";
import {
  loginRateLimit,
  registrationRateLimit,
  generalRateLimit,
} from "../middlewares/rateLimiter.js";

const router = express.Router();

router.post("/patient/register", registrationRateLimit, patientRegister);
router.post("/login", loginRateLimit, login);
router.post("/admin/addnew", generalRateLimit, isAdminAuthenticated, addNewAdmin);
router.post("/doctor/addnew", generalRateLimit, isAdminAuthenticated, addNewDoctor);

router.get("/doctors", getAllDoctors);
router.get("/patient/me", isPatientAuthenticated, getUserDetails);
router.get("/admin/me", isAdminAuthenticated, getUserDetails);
router.post("/patient/logout", isPatientAuthenticated, logoutPatient);
router.post("/admin/logout", isAdminAuthenticated, logoutAdmin);

export default router;
