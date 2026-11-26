import { Collection, MongoClient } from "mongodb";
import type { AlumnoT } from "../models/types"
import type { AsignaturaT } from "../models/types"


const client = new MongoClient("mongodb+srv://adrianolivapizarro_db_user:adrian1A@cluster0.zgp1mii.mongodb.net/");


let alumnosCollection: Collection<AlumnoT>;
let asignaturasCollection: Collection<AsignaturaT>;

export const connectDB = async () => {
    await client.connect();

    const db = client.db("Universidad");

    alumnosCollection = db.collection<AlumnoT>("alumnos");

    asignaturasCollection = db.collection<AsignaturaT>("asignaturas");

    console.log("Conectado a Mongo")
};

export const getAlumnosCollection = () => {
    return alumnosCollection
}

export const getAsignaturasCollection = () => {
    return asignaturasCollection
}