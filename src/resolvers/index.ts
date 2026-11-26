import { getAlumnosCollection, getAsignaturasCollection } from "../config/db";
import { ObjectId } from "mongodb";
import type { AlumnoPatchT, AlumnoT, AsignaturaPatchT, AsignaturaT } from "../models/types";


const checkAsignaturasExistentes = async (asignaturasIds: ObjectId[]) => {
    const collectionAsignaturas = getAsignaturasCollection();
    const asignaturasExistentes = await collectionAsignaturas.find({ _id: { $in: asignaturasIds } }).toArray();
    if (asignaturasExistentes.length !== asignaturasIds.length) {
        throw new Error("Algunas asignaturas no existen");
    }
}

const checkAlumnosExistentes = async (alumnosIds: ObjectId[]) => {
    const collectionAlumnos = getAlumnosCollection();
    const alumnosExistentes = await collectionAlumnos.find({ _id: { $in: alumnosIds } }).toArray();
    if (alumnosExistentes.length !== alumnosIds.length) {
        throw new Error("Algunos alumnos no existen");
    }
}

export const resolvers = {
    Query:{
        alumnos: async () => {
            const collection = getAlumnosCollection();

            return await collection.find().toArray();
        },
        alumno: (_: unknown, args: { id: string}) => {
            const id = new ObjectId(args.id);
            const collection = getAlumnosCollection();
            return collection.findOne({ _id: id });
        },
        alumnosPorEdad: (_:unknown, args: { edad: number}) => {
            const { edad } = args;
            const collection = getAlumnosCollection();
            return collection.find({ edad }).toArray();
        },
        asignaturas: async () => {
            const collection = getAsignaturasCollection();

            return await collection.find().toArray();
        },
        asignatura: (_: unknown, args: { id: string}) => {
            const id = new ObjectId(args.id);
            const collection = getAsignaturasCollection();
            return collection.findOne({ _id: id });
        },
        asignaturasPorCurso: (_:unknown, args: { curso: number}) => {
            const { curso } = args;
            const collection = getAsignaturasCollection();
            return collection.find({ curso }).toArray();
        },
        alumnosPorAsignatura: async (_:unknown, args: { asignaturaId: string}) => {
            const collectionAsignaturas = getAsignaturasCollection();
            const asignatura = await collectionAsignaturas.findOne({ _id: new ObjectId(args.asignaturaId) });
            if (!asignatura) {
                throw new Error("La asignatura no existe");
            }
            const collectionAlumnos = getAlumnosCollection();
            return collectionAlumnos.find({ _id: { $in: asignatura.alumnos as ObjectId[] } }).toArray();
        },
        asignaturasPorAlumno: async (_:unknown, args: { alumnoId: string}) => {
            const collectionAlumnos = getAlumnosCollection();
            const alumno = await collectionAlumnos.findOne({ _id: new ObjectId(args.alumnoId) });
            if (!alumno) {
                throw new Error("El alumno no existe");
            }
            const collectionAsignaturas = getAsignaturasCollection();
            return collectionAsignaturas.find({ _id: { $in: alumno.asignaturas as ObjectId[] } }).toArray();
        }
    },
    Mutation:{
        crearAlumno: async (_:unknown, args: { input : AlumnoT }) => {
            const collection = getAlumnosCollection();

            const nuevoAlumno:AlumnoT = {
                ...args.input,
                asignaturas: args.input.asignaturas ? args.input.asignaturas.map(idAsignatura => new ObjectId(idAsignatura as string)) : []
            }

            await checkAsignaturasExistentes(nuevoAlumno.asignaturas as ObjectId[]);

            const insertado = await collection.insertOne(nuevoAlumno);

            const collectionAsignaturas = getAsignaturasCollection();
            const asignaturas = await collectionAsignaturas.find({ _id: { $in: nuevoAlumno.asignaturas as ObjectId[] } }).toArray();
            asignaturas.forEach((asignatura) => {
                collectionAsignaturas.findOneAndUpdate(
                    { _id: asignatura._id },
                    { $set: { alumnos: [...(asignatura.alumnos as ObjectId[]), insertado.insertedId] } }
                );
            });

            const nuevoAlumnoConId = await collection.findOne({
                _id: insertado.insertedId
            });

            return nuevoAlumnoConId;
        },
        actualizarAlumno: async (_:unknown, args: { id: string, input: AlumnoPatchT }) => {
            const collection = getAlumnosCollection();
            const id = new ObjectId(args.id);
            if (args.input.asignaturas) {
                args.input.asignaturas = args.input.asignaturas.map(idAsignatura => new ObjectId(idAsignatura as string));
                await checkAsignaturasExistentes(args.input.asignaturas as ObjectId[]);
            }
            return collection.findOneAndUpdate(
                { _id: id },
                { $set: args.input },
                { returnDocument: "after" }
            );
        },
        eliminarAlumno: async (_:unknown, args: { id: string }) => {
            const collection = getAlumnosCollection();
            const id = new ObjectId(args.id);
            const alumnoEliminado = await collection.findOneAndDelete({ _id: id });
            if (!alumnoEliminado) {
                throw new Error("El alumno no existe");
            }

            const collectionAsignaturas = getAsignaturasCollection();
            const asignaturas = await collectionAsignaturas.find().toArray();
            asignaturas.forEach((asignatura) => {
                const alumnos = asignatura.alumnos as ObjectId[];
                if (alumnos.find(idAlumno => String(idAlumno) === args.id)) {
                    collectionAsignaturas.findOneAndUpdate(
                        { _id: asignatura._id },
                        { $set: { alumnos: alumnos.filter(idAlumno => String(idAlumno) !== args.id) } }
                    );
                }
            });

            return alumnoEliminado;
        },
        crearAsignatura: async (_:unknown, args: { input : AsignaturaT }) => {
            const collection = getAsignaturasCollection();

            const nuevaAsignatura:AsignaturaT = {
                ...args.input,
                alumnos: args.input.alumnos ? args.input.alumnos.map(idAlumno => new ObjectId(idAlumno as string)) : []
            }

            await checkAlumnosExistentes(nuevaAsignatura.alumnos as ObjectId[]);

            const insertada = await collection.insertOne(nuevaAsignatura);

            const collectionAlumnos = getAlumnosCollection();
            const alumnos = await collectionAlumnos.find({ _id: { $in: nuevaAsignatura.alumnos as ObjectId[] } }).toArray();
            alumnos.forEach((alumno) => {
                collectionAlumnos.findOneAndUpdate(
                    { _id: alumno._id },
                    { $set: { asignaturas: [...(alumno.asignaturas as ObjectId[]), insertada.insertedId] } }
                );
            });

            const nuevaAsignaturaConId = await collection.findOne({
                _id: insertada.insertedId
            });

            return nuevaAsignaturaConId;
        },
        actualizarAsignatura: async (_:unknown, args: { id: string, input: AsignaturaPatchT }) => {
            const collection = getAsignaturasCollection();
            const id = new ObjectId(args.id);
            if (args.input.alumnos) {
                args.input.alumnos = args.input.alumnos.map(idAlumno => new ObjectId(idAlumno as string));
                await checkAlumnosExistentes(args.input.alumnos as ObjectId[]);
            }
            return collection.findOneAndUpdate(
                { _id: id },
                { $set: args.input },
                { returnDocument: "after" }
            );
        },
        eliminarAsignatura: async (_:unknown, args: { id: string }) => {
            const collection = getAsignaturasCollection();
            const id = new ObjectId(args.id);
            const asignaturaEliminada = await collection.findOneAndDelete({ _id: id });
            if (!asignaturaEliminada) {
                throw new Error("La asignatura no existe");
            }

            const collectionAlumnos = getAlumnosCollection();
            const alumnos = await collectionAlumnos.find().toArray();
            alumnos.forEach((alumno) => {
                const asignaturas = alumno.asignaturas as ObjectId[];
                if (asignaturas.find(idAsignatura => String(idAsignatura) === args.id)) {
                    collectionAlumnos.findOneAndUpdate(
                        { _id: alumno._id },
                        { $set: { asignaturas: asignaturas.filter(idAsignatura => String(idAsignatura) !== args.id) } }
                    );
                }
            });

            return asignaturaEliminada;
        },
        matricularAlumno: async (_:unknown, args: { alumnoId: string, asignaturaId: string }) => {
            const collectionAlumnos = getAlumnosCollection();
            const collectionAsignaturas = getAsignaturasCollection();
            const alumnoId = new ObjectId(args.alumnoId);
            const asignaturaId = new ObjectId(args.asignaturaId);

            const alumno = await collectionAlumnos.findOne({ _id: alumnoId });
            if (!alumno) {
                throw new Error("El alumno no existe");
            }
            const asignatura = await collectionAsignaturas.findOne({ _id: asignaturaId });
            if (!asignatura) {
                throw new Error("La asignatura no existe");
            }

            const asignaturasAlumno = alumno.asignaturas as ObjectId[];
            if (asignaturasAlumno.find(idAsignatura => String(idAsignatura) === args.asignaturaId)) {
                throw new Error("El alumno ya está matriculado en esa asignatura");
            }

            await collectionAsignaturas.findOneAndUpdate(
                { _id: asignaturaId },
                { $set: { alumnos: [...(asignatura.alumnos as ObjectId[]), alumnoId] } }
            );

            return collectionAlumnos.findOneAndUpdate(
                { _id: alumnoId },
                { $set: { asignaturas: [...asignaturasAlumno, asignaturaId] } },
                { returnDocument: "after" }
            );
        },
        desmatricularAlumno: async (_:unknown, args: { alumnoId: string, asignaturaId: string }) => {
            const collectionAlumnos = getAlumnosCollection();
            const collectionAsignaturas = getAsignaturasCollection();
            const alumnoId = new ObjectId(args.alumnoId);
            const asignaturaId = new ObjectId(args.asignaturaId);

            const alumno = await collectionAlumnos.findOne({ _id: alumnoId });
            if (!alumno) {
                throw new Error("El alumno no existe");
            }
            const asignatura = await collectionAsignaturas.findOne({ _id: asignaturaId });
            if (!asignatura) {
                throw new Error("La asignatura no existe");
            }

            const asignaturasAlumno = alumno.asignaturas as ObjectId[];
            if (!asignaturasAlumno.find(idAsignatura => String(idAsignatura) === args.asignaturaId)) {
                throw new Error("El alumno no está matriculado en esa asignatura");
            }

            await collectionAsignaturas.findOneAndUpdate(
                { _id: asignaturaId },
                { $set: { alumnos: (asignatura.alumnos as ObjectId[]).filter(idAlumno => String(idAlumno) !== args.alumnoId) } }
            );

            return collectionAlumnos.findOneAndUpdate(
                { _id: alumnoId },
                { $set: { asignaturas: asignaturasAlumno.filter(idAsignatura => String(idAsignatura) !== args.asignaturaId) } },
                { returnDocument: "after" }
            );
        }
    },
    AlumnoT: {
        asignaturas: async (parent: AlumnoT) => {
            const collectionAsignaturas = getAsignaturasCollection();
            const asignaturas = await collectionAsignaturas.find({ _id: { $in: parent.asignaturas as ObjectId[] } }).toArray();
            return asignaturas;
        }
    },
    AsignaturaT: {
        id: (parent: AsignaturaT) => {
            return parent._id;
        },
        alumnos: async (parent: AsignaturaT) => {
            const collectionAlumnos = getAlumnosCollection();
            const alumnos = await collectionAlumnos.find({ _id: { $in: parent.alumnos as ObjectId[] } }).toArray();
            return alumnos;
        }
    }
};