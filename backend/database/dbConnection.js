import mongoose from "mongoose";

export const dbConnection = () => {
  mongoose.set("sanitizeFilter", true);
  mongoose
    .connect(process.env.MONGO_URI, {
      dbName: "hospitalDB",
    })
    .then(() => {
      console.log("Connected to database!");
    })
    .catch((err) => {
      console.log("Some error occured while connecting to database:", err);
    });
};
