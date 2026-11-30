import express from "express";
import { teacherList } from "./teacherManagement.ts";

const routeTeacherManagement = express.Router();

routeTeacherManagement.get("/list", teacherList);

export default routeTeacherManagement;