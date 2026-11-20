import axios from "axios";

const api = axios.create({
    baseURL: "localhost:3000",
    withCredentials: true,
})