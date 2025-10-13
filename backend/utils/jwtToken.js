export const generateToken = (user, message, statusCode, res) => {
  const token = user.generateJsonWebToken();

  // Map cookie name based on user role
  const cookieName =
    user.role === "Admin"
      ? "adminToken"
      : user.role === "Patient"
      ? "patientToken"
      : user.role === "Doctor"
      ? "doctorToken"
      : "userToken";

  const isProd = process.env.NODE_ENV === "production";

  // CRITICAL: Create sanitized user object WITHOUT password
  const userResponse = {
    _id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    nic: user.nic,
    dob: user.dob,
    gender: user.gender,
    role: user.role,
    // Conditionally include doctor-specific fields
    ...(user.doctorDepartment && { doctorDepartment: user.doctorDepartment }),
    ...(user.docAvatar && { 
      docAvatar: {
        public_id: user.docAvatar.public_id,
        url: user.docAvatar.url
      } 
    }),
    // Include Google auth fields if they exist
    ...(user.fromGoogle !== undefined && { fromGoogle: user.fromGoogle }),
    ...(user.provider && { provider: user.provider }),
    ...(user.emailVerified !== undefined && { emailVerified: user.emailVerified }),
    ...(user.profileCompleted !== undefined && { profileCompleted: user.profileCompleted }),
    ...(user.avatar && { avatar: user.avatar }),
  };

  res
    .status(statusCode)
    .cookie(cookieName, token, {
      expires: new Date(
        Date.now() + Number(process.env.COOKIE_EXPIRE) * 24 * 60 * 60 * 1000
      ),
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
    })
    .json({
      success: true,
      message,
      user: userResponse, // Sanitized user object (NO password, NO failedLoginAttempts, NO __v)
      token,
    });
};