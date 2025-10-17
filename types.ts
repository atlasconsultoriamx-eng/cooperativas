export enum Tab {
    Portada = 'Portada',
    Concepto = '¿Qué es una Cooperativa?',
    Pasos = 'Pasos para Constituirla',
    PrimerosPasos = 'Primeros Pasos',
    Gestion = 'Gestión de Socios y Acta',
    Formatos = 'Formatos Descargables',
    Legal = 'Marco Jurídico',
    Contacto = 'Contacto'
}

export interface Socio {
    id: number;
    name: string;
    curp: string;
    rfc: string;
    address: string;
    docs: {
        ine: string | null;
        domicilio: string | null;
        curpDoc: string | null;
    };
}

export interface CoopData {
    coopName: string;
    coopAddress: string;
    coopObject: string;
    coopStatutes: string;
    coopResponsibility: 'Limitada' | 'Suplementada';
    certValue: number;
}