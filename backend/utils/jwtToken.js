export const generateToken = (user, message, statusCode, res) => {
  const token = user.generateJsonWebToken();

  // Fix: map cookie name for all roles (Admin/Patient/Doctor)
  const cookieName =
    user.role === "Admin"
      ? "adminToken"
      : user.role === "Patient"
      ? "patientToken"
      : "doctorToken";

  const isProd = process.env.NODE_ENV === "production";

  const isProduction = process.env.NODE_ENV === 'production';

  res
    .status(statusCode)
    .cookie(cookieName, token, {
      expires: new Date(
        Date.now() + Number(process.env.COOKIE_EXPIRE) * 24 * 60 * 60 * 1000
      ),
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: 'strict', // prevents cross-site requests 
      path: '/',       

    })
    .json({
      success: true,
      message,
      user,
      token,
    });
};

