import React, { useCallback, useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import { Paginator } from 'primereact/paginator';

const API_URL = 'http://localhost:8081/solicitud';

export interface Medicamento {
    id: number;
    nombreMedicamento: string;
    tipoPos: boolean;
}

export interface SolicitudRegistrada {
    id: number;
    numeroOrden: string;
    direccion: string;
    telefono?: string;
    correo?: string;
    usuario?: string;
    medicine?: {
        id?: number;
        nombreMedicamento?: string;
        nombre?: string;
    } | null;
}

interface FormularioNoPos {
    numeroOrden: string;
    direccion: string;
    telefono: string;
    email: string;
}

interface MedicamentosPanelProps {
    usuarioLogueado: string;
    emailInicial?: string;
    telefonoInicial?: string;
    onCerrarSesion: () => void;
}

function normalizarMedicamento(raw: Record<string, unknown>, index: number): Medicamento {
    const id = Number(raw.id ?? index + 1);

    const nombreCandidato =
        raw.nombreMedicamento ??
        raw.name_medicine ??
        raw.nombre ??
        raw.name ??
        '';

    const tipoCandidato =
        raw.tipoPos ??
        false;

    const tipoPos =
        typeof tipoCandidato === 'boolean'
            ? tipoCandidato
            : String(tipoCandidato).toLowerCase() === 'true' ||
              String(tipoCandidato).toLowerCase() === 'no pos' ||
              String(tipoCandidato).toLowerCase() === 'nopos';

    return {
        id,
        nombreMedicamento: String(nombreCandidato),
        tipoPos
    };
}

function normalizarSolicitud(raw: Record<string, unknown>, index: number): SolicitudRegistrada {
    const medRaw = (raw.medicine ?? raw.medicamento) as Record<string, unknown> | null | undefined;
    const nombreMed = medRaw
        ? String(medRaw.nombreMedicamento ?? medRaw.name_medicine ?? medRaw.nombre ?? '')
        : '';

    return {
		
        id: Number(raw.id ?? index + 1),
        numeroOrden: String(raw.numeroOrden ?? raw.number_orden ?? ''),
        direccion: String(raw.direccion ?? raw.address ?? ''),
        telefono: raw.telefono ? String(raw.telefono) : undefined,
        correo: raw.correo ? String(raw.correo) : undefined,
        usuario: raw.usuario ? String(raw.usuario) : undefined,
        medicine: medRaw
            ? {
                  id: medRaw.id !== undefined ? Number(medRaw.id) : undefined,
                  nombreMedicamento: nombreMed
              }
            : null
    };
}

export default function Solicitud({
    usuarioLogueado,
    emailInicial = '',
    telefonoInicial = '',
    onCerrarSesion
}: MedicamentosPanelProps) {
	
    const [vista, setVista] = useState<'medicamentos' | 'solicitudes'>('medicamentos');

    const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
    const [cargando, setCargando] = useState<boolean>(true);
    const [errorCarga, setErrorCarga] = useState<string | null>(null);
    const [enviando, setEnviando] = useState<boolean>(false);
    const [medicamentoSeleccionado, setMedicamentoSeleccionado] = useState<Medicamento | null>(null);

    const [solicitudes, setSolicitudes] = useState<SolicitudRegistrada[]>([]);
    const [cargandoSolicitudes, setCargandoSolicitudes] = useState<boolean>(false);
    const [errorSolicitudes, setErrorSolicitudes] = useState<string | null>(null);

    const [first, setFirst] = useState<number>(0);
    const [rows, setRows] = useState<number>(5);

    const [formNoPos, setFormNoPos] = useState<FormularioNoPos>({
        numeroOrden: '',
        direccion: '',
        telefono: telefonoInicial,
        email: emailInicial
    });

    useEffect(() => {
        const controller = new AbortController();

        const cargarMedicamentos = async () => {
            setCargando(true);
            setErrorCarga(null);
            try {
                const res = await fetch(`${API_URL}/all`, { signal: controller.signal });
                if (!res.ok) {
                    throw new Error(`Error HTTP ${res.status}`);
                }
                const data: unknown = await res.json();
                const lista = Array.isArray(data)
                    ? data.map((item, idx) =>
                          normalizarMedicamento((item ?? {}) as Record<string, unknown>, idx)
                      )
                    : [];

                setMedicamentos(lista);
            } catch (err) {
                if ((err as Error).name === 'AbortError') return;
				
                setErrorCarga('No se pudieron cargar las solicitudes desde el servidor.');
                Swal.fire({
                    icon: 'error',
                    title: 'Error al cargar',
                    text: 'No fue posible obtener la lista de la base de datos.',
                    confirmButtonText: 'Entendido'
                });
            } finally {
                setCargando(false);
            }
        };

        cargarMedicamentos();
        return () => controller.abort();
    }, []);

    const cargarSolicitudes = useCallback(async () => {
        setCargandoSolicitudes(true);
        setErrorSolicitudes(null);
        try {
            const res = await fetch(`${API_URL}/obtSolicitud`);
            if (!res.ok) {
                throw new Error(`Error HTTP ${res.status}`);
            }
            const data: unknown = await res.json();
            const lista = Array.isArray(data)
                ? data.map((item, idx) =>
                      normalizarSolicitud((item ?? {}) as Record<string, unknown>, idx)
                  )
                : [];
            setSolicitudes(lista);
            setFirst(0);
        } catch {
            setErrorSolicitudes('No se pudieron cargar las solicitudes registradas.');
        } finally {
            setCargandoSolicitudes(false);
        }
    }, []);

    const abrirPanelSolicitudes = () => {
        setMedicamentoSeleccionado(null);
        setFirst(0);
        setVista('solicitudes');
        cargarSolicitudes();
    };

    const volverAMedicamentos = () => {
        setVista('medicamentos');
    };

	const onPageChange = (event: { first: number; rows: number }) => {
	    setFirst(event.first);
	    setRows(event.rows);
	};
	
    const solicitudesPaginadas = solicitudes.slice(first, first + rows);

    const seleccionarMedicamento = (med: Medicamento) => {
        setMedicamentoSeleccionado(med);
        if (med.tipoPos) {
            setFormNoPos((prev) => ({
                numeroOrden: '',
                direccion: prev.direccion,
                telefono: prev.telefono || telefonoInicial,
                email: prev.email || emailInicial
            }));
        }
    };

    const manejarEnvioNoPos = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const numeroOrden = formNoPos.numeroOrden.trim();
        const direccion = formNoPos.direccion.trim();
        const telefonoNoPos = formNoPos.telefono.trim();
        const emailNoPos = formNoPos.email.trim();

        if (!numeroOrden || !direccion || !telefonoNoPos || !emailNoPos) {
            Swal.fire({
                icon: 'warning',
                title: 'Campos obligatorios',
                text: 'Completa Número de orden, Dirección, Teléfono y Correo electrónico.',
                confirmButtonText: 'Entendido'
            });
            return;
        }

        setEnviando(true);
        try {
            const payload = {
                numeroOrden,
                direccion,
                correo: emailNoPos,
                telefono: telefonoNoPos,
                usuario: usuarioLogueado,
                medicine: medicamentoSeleccionado
                    ? { id: medicamentoSeleccionado.id }
                    : null
            };

            const res = await fetch(`${API_URL}/saved`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (!res.ok) {
                throw new Error(`Error HTTP ${res.status}`);
            }

            Swal.fire({
                icon: 'success',
                title: 'Solicitud NO POS registrada',
                text: `Orden ${numeroOrden} asociada a ${medicamentoSeleccionado?.nombreMedicamento ?? 'medicamento'}.`,
                confirmButtonText: 'Aceptar'
            });

            setFormNoPos({
                numeroOrden: '',
                direccion: '',
                telefono: '',
                email: ''
            });
        } catch {
            Swal.fire({
                icon: 'error',
                title: 'Error al guardar',
                text: 'No se pudo registrar la solicitud NO POS en la base de datos.',
                confirmButtonText: 'Entendido'
            });
        } finally {
            setEnviando(false);
        }
    };

    return (
        <div
            style={{
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.5rem',
                padding: '1.5rem',
                maxWidth: '640px',
                margin: '0 auto'
            }}
        >
            {/* Barra superior */}
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap'
                }}
            >
                <div>
                    <h2 style={{ margin: 0 }}>
                        {vista === 'medicamentos' ? 'Lista de medicamentos' : 'Consulta de solicitudes'}
                    </h2>
                    <small>Usuario: {usuarioLogueado}</small>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {vista === 'medicamentos' ? (
                        <Button
                            type="button"
                            label="Consultar solicitudes"
                            severity="info"
                            onClick={abrirPanelSolicitudes}
                        />
                    ) : (
                        <Button
                            type="button"
                            label="Volver a medicamentos"
                            severity="info"
                            onClick={volverAMedicamentos}
                        />
                    )}
                    <Button
                        type="button"
                        label="Cerrar sesión"
                        severity="secondary"
                        onClick={onCerrarSesion}
                    />
                </div>
            </div>

            {/* formulario medicamento */}
            {vista === 'medicamentos' && (
                <>
                    {cargando && <p>Cargando medicamentos...</p>}

                    {!cargando && errorCarga && <p>{errorCarga}</p>}

                    {!cargando && !errorCarga && medicamentos.length === 0 && (
                        <p>No hay medicamentos registrados en la base de datos.</p>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {medicamentos.map((med) => {
                            const seleccionado = medicamentoSeleccionado?.id === med.id;
                            return (
                                <div
                                    key={med.id}
                                    style={{
                                        border: seleccionado ? '2px solid #3085d6' : '1px solid #d1d5db',
                                        borderRadius: '8px',
                                        padding: '0.85rem 1rem',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: '1rem'
                                    }}
                                >
                                    <div>
                                        <strong>Nombre: {med.nombreMedicamento}</strong>
                                        <div>
                                            <small>
                                                Tipo: {med.tipoPos ? 'NO POS' : 'POS'}
                                            </small>
                                        </div>
                                    </div>
                                    <Button
                                        type="button"
                                        label={seleccionado ? 'Seleccionado' : 'Seleccionar'}
                                        onClick={() => seleccionarMedicamento(med)}
                                    />
                                </div>
                            );
                        })}
                    </div>

                    {medicamentoSeleccionado && !medicamentoSeleccionado.tipoPos && (
                        <div
                            style={{
                                border: '1px solid #d1d5db',
                                borderRadius: '8px',
                                padding: '1rem'
                            }}
                        >
                            <strong>{medicamentoSeleccionado.nombreMedicamento}</strong> es POS.
                        </div>
                    )}

                    {medicamentoSeleccionado?.tipoPos && (
                        <form
                            onSubmit={manejarEnvioNoPos}
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.9rem',
                                border: '1px solid #d1d5db',
                                borderRadius: '8px',
                                padding: '1.25rem'
                            }}
                        >
                            <h3 style={{ margin: 0 }}>
                                Formulario NO POS — {medicamentoSeleccionado.nombreMedicamento}
                            </h3>

                            <InputText
                                placeholder="Número de orden *"
                                value={formNoPos.numeroOrden}
                                onChange={(e) =>
                                    setFormNoPos((prev) => ({ ...prev, numeroOrden: e.target.value }))
                                }
                                required
                                style={{ width: '100%' }}
                            />

                            <InputText
                                placeholder="Dirección *"
                                value={formNoPos.direccion}
                                onChange={(e) =>
                                    setFormNoPos((prev) => ({ ...prev, direccion: e.target.value }))
                                }
                                required
                                style={{ width: '100%' }}
                            />

                            <InputText
                                placeholder="Teléfono *"
                                value={formNoPos.telefono}
                                onChange={(e) =>
                                    setFormNoPos((prev) => ({ ...prev, telefono: e.target.value }))
                                }
                                required
                                style={{ width: '100%' }}
                            />

                            <InputText
                                type="email"
                                placeholder="Correo electrónico *"
                                value={formNoPos.email}
                                onChange={(e) =>
                                    setFormNoPos((prev) => ({ ...prev, email: e.target.value }))
                                }
                                required
                                style={{ width: '100%' }}
                            />

                            <Button
                                type="submit"
                                label={enviando ? 'Enviando...' : 'Enviar solicitud NO POS'}
                                disabled={enviando}
                                style={{ width: '100%' }}
                            />
                        </form>
                    )}
                </>
            )}

            {/* solicitudes */}
            {vista === 'solicitudes' && (
                <div
                    style={{
                        border: '1px solid #d1d5db',
                        borderRadius: '8px',
                        padding: '1.25rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '1rem'
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.75rem'
                        }}
                    >
                        <h3 style={{ margin: 0 }}>
                            Solicitudes registradas ({solicitudes.length})
                        </h3>
                        <Button
                            type="button"
                            label="Actualizar"
                            severity="secondary"
                            onClick={cargarSolicitudes}
                            disabled={cargandoSolicitudes}
                        />
                    </div>

                    {cargandoSolicitudes && <p>Cargando solicitudes...</p>}

                    {!cargandoSolicitudes && errorSolicitudes && <p>{errorSolicitudes}</p>}

                    {!cargandoSolicitudes && !errorSolicitudes && solicitudes.length === 0 && (
                        <p>No hay solicitudes registradas aún.</p>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {solicitudesPaginadas.map((sol) => (
                            <div
                                key={sol.id}
                                style={{
                                    border: '1px solid #e5e7eb',
                                    borderRadius: '8px',
                                    padding: '0.9rem 1rem',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.35rem'
                                }}
                            >
                                <div>
                                    <strong>Orden:</strong> {sol.numeroOrden || '—'}
                                </div>
                                <div>
                                    <strong>Dirección:</strong> {sol.direccion || '—'}
                                </div>
                                {(sol.correo) && (
                                    <div>
                                        <strong>Correo:</strong> {sol.correo}
                                    </div>
                                )}
                                {sol.telefono && (
                                    <div>
                                        <strong>Teléfono:</strong> {sol.telefono}
                                    </div>
                                )}
                                {sol.medicine?.nombreMedicamento && (
                                    <div>
                                        <strong>Medicamento:</strong> {sol.medicine.nombreMedicamento}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {!cargandoSolicitudes && !errorSolicitudes && solicitudes.length > 0 && (
                        <Paginator
                            first={first}
                            rows={rows}
                            totalRecords={solicitudes.length}
                            rowsPerPageOptions={[5, 10, 20]}
                            onPageChange={onPageChange}
                        />
                    )}
                </div>
            )}
        </div>
    );
}