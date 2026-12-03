import React, { useState } from 'react';
import Swal from 'sweetalert2';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';

import Solicitud from '../solicitud/Solicitud';

const API_URL = 'http://localhost:8080/auth';

interface UsuarioExistente {
    email?: string;
    telefono?: string;
}

export default function LoginPanel() {
    const [nombre, setNombre] = useState('');
    const [apellido, setApellido] = useState('');
    const [password, setPassword] = useState('');
    const [cargando, setCargando] = useState(false);
    const [esRegistro, setEsRegistro] = useState(false);

    const [email, setEmail] = useState('');
    const [telefono, setTelefono] = useState('');
    const [usuarios] = useState<UsuarioExistente[]>([]);

    const [usuarioLogueado, setUsuarioLogueado] = useState<string | null>(null);

    const limpiarCampos = () => {
        setNombre('');
        setApellido('');
        setEmail('');
        setTelefono('');
        setPassword('');
    };

    const manejarLogin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setCargando(true);

        const credencialesLogin = {
            nombre: nombre.trim(),
            password: password
        };

        try {
            const respuesta = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(credencialesLogin)
            });

            const textoRespuesta = await respuesta.text();
            let data: unknown = textoRespuesta;

            if (textoRespuesta) {
                try {
                    data = JSON.parse(textoRespuesta);
                } catch {
                    console.log(data)
                }
            }

            if (!respuesta.ok) {
                Swal.fire({
                    icon: 'warning',
                    title: '¡Atención!',
                    text: 'Credenciales incorrectas o usuario no registrado.',
                    confirmButtonText: 'Entendido',
                    confirmButtonColor: '#3085d6',
                    customClass: {
                        container: 'swal-high-z-index'
                    }
                });
                return;
            }

            const nombreUsuario =
                typeof data === 'object' &&
                    data !== null &&
                    'nombre' in data &&
                    typeof data.nombre === 'string'
                    ? data.nombre
                    : credencialesLogin.nombre;

            setUsuarioLogueado(nombreUsuario);

            Swal.mixin({
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 3000,
                timerProgressBar: true,
                didOpen: (toast) => {
                    toast.onmouseenter = Swal.stopTimer;
                    toast.onmouseleave = Swal.resumeTimer;
                },
            }).fire({
                icon: 'success',
                title: 'Inicio de sesión exitoso'
            });
        } catch {
            Swal.fire({
                icon: 'error',
                title: 'Error de conexión',
                text: 'No se pudo conectar con el servidor.'
            });
        } finally {
            setCargando(false);
        }
    };

    const manejarRegistro = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const emailLimpio = email ? email.trim() : '';
        const telefonoLimpio = telefono ? telefono.trim() : '';
		
		if ( nombre == '' || emailLimpio == '' || telefonoLimpio == '' || password == '' ) {
            Swal.fire({
                icon: 'warning',
                title: '¡Atención!',
                text: 'Campos obligatorios',
                confirmButtonText: 'Entendido',
                confirmButtonColor: '#3085d6',
                customClass: {
                    container: 'swal-high-z-index'
                }
            });
			return;
        }
        if (emailLimpio !== '') {
            const correoExiste = usuarios.some(
                (u) =>
                    u.email &&
                    u.email.toLowerCase() === emailLimpio.toLowerCase()
            );
            if (correoExiste) {
                Swal.fire({
                    title: 'Este correo ya está registrado. Intenta iniciar sesión.',
                    icon: 'warning',
                    customClass: {
                        container: 'swal-high-z-index'
                    }
                });
                return;
            }
        }

        const nuevoUsuarioBD = {
            nombre: nombre.trim(),
            apellido: apellido.trim(),
            telefono: telefono.trim(),
            email: email.trim(),
            password: password.trim()
        };

        setCargando(true);

        try {
            const headers: Record<string, string> = {
                'Content-Type': 'application/json'
            };

            const respuesta = await fetch(`${API_URL}/register`, {
                method: 'POST',
                headers,
                body: JSON.stringify(nuevoUsuarioBD)
            });

            if (respuesta.ok) {
                Swal.mixin({
                    toast: true,
                    position: 'top-end',
                    showConfirmButton: false,
                    timer: 3000,
                    timerProgressBar: true,
                    didOpen: (toast) => {
                        toast.onmouseenter = Swal.stopTimer;
                        toast.onmouseleave = Swal.resumeTimer;
                    }
                }).fire({
                    icon: 'success',
                    title: '¡Registro exitoso!'
                });
                limpiarCampos();
                setEsRegistro(false);
            } else {
                const errorTexto = await respuesta.text();
                Swal.fire({
                    icon: 'warning',
                    title: 'No se pudo completar el registro',
                    text: errorTexto || 'Verifica los datos ingresados.',
                    confirmButtonText: 'Entendido',
                    customClass: {
                        container: 'swal-high-z-index'
                    }
                });
            }
        } catch {
            Swal.fire({
                icon: 'error',
                title: 'Ups... ¡Algo salió mal!',
                text: 'inténtarlo de nuevo'
            });
        } finally {
            setCargando(false);
        }
    };

    if (usuarioLogueado) {
        return (
            <Solicitud
                usuarioLogueado={usuarioLogueado}
                emailInicial={email}
                telefonoInicial={telefono}
                onCerrarSesion={() => {
                    setUsuarioLogueado(null);
                    setPassword('');
                }}
            />
        );
    }

    return (
        <div
            style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
            }}
        >
            <form
                onSubmit={esRegistro ? manejarRegistro : manejarLogin}
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                    width: '100%',
                    maxWidth: '360px'
                }}
            >
                <InputText
                    placeholder="Usuario"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    style={{ width: '100%' }}
                />

                {esRegistro && (
                    <>
                        <InputText
                            placeholder="Apellido"
                            value={apellido}
                            onChange={(e) => setApellido(e.target.value)}
                            style={{ width: '100%' }}
                        />

                        <InputText
                            placeholder="Correo electrónico"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            style={{ width: '100%' }}
                        />

                        <InputText
                            placeholder="Teléfono"
                            value={telefono}
                            onChange={(e) => setTelefono(e.target.value)}
                            style={{ width: '100%' }}
                        />
                    </>
                )}

                <InputText
                    type="password"
                    placeholder="Contraseña"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{ width: '100%' }}
                />

                <Button
                    type="submit"
                    label={
                        cargando
                            ? esRegistro
                                ? 'Registrando...'
                                : 'Ingresando...'
                            : esRegistro
                                ? 'Registrarse'
                                : 'Iniciar sesión'
                    }
                    disabled={cargando}
                    style={{ width: '100%' }}
                />

                <Button
                    type="button"
                    severity="secondary"
                    text
                    label={
                        esRegistro
                            ? 'Inicia sesión'
                            : 'Registrarse'
                    }
                    onClick={() => {
                        limpiarCampos();
                        setEsRegistro((prev) => !prev);
                    }}
                    style={{ width: '100%' }}
                />
            </form>
        </div>
    );
}