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
import { googleLogin } from "../controller/userController.js";

const router = express.Router();

router.post("/login", login);
router.post("/google/login", googleLogin);
router.post("/admin/addnew", isAdminAuthenticated, addNewAdmin);
router.post("/doctor/addnew", isAdminAuthenticated, addNewDoctor);
import {
  loginRateLimit,
  registrationRateLimit,
  generalRateLimit,
} from "../middlewares/rateLimiter.js";

router.post("/patient/register", registrationRateLimit, patientRegister);
router.post("/login", loginRateLimit, login);

router.get("/doctors", getAllDoctors);
router.get("/patient/me", isPatientAuthenticated, getUserDetails);
router.get("/admin/me", isAdminAuthenticated, getUserDetails);
router.post("/patient/logout", isPatientAuthenticated, logoutPatient);
router.post("/admin/logout", isAdminAuthenticated, logoutAdmin);

export default router;
