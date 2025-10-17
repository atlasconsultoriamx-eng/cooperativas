import React, { useState, useCallback, useEffect } from 'react';
import { Tab, Socio, CoopData } from './types';
import { generateContent } from './services/geminiService';
import { TEMPLATES } from './constants';
import Header from './components/Header';
import Tabs from './components/Tabs';
import LoadingOverlay from './components/LoadingOverlay';
import PortadaTab from './components/tabs/PortadaTab';
import ConceptoTab from './components/tabs/ConceptoTab';
import PasosTab from './components/tabs/PasosTab';
import HerramientasIATab from './components/tabs/HerramientasIATab';
import GestionTab from './components/tabs/GestionTab';
import FormatosTab from './components/tabs/FormatosTab';
import LegalTab from './components/tabs/LegalTab';
import ContactoTab from './components/tabs/ContactoTab';
import Footer from './components/Footer';

// A type guard to access jsPDF from the window object
declare global {
    interface Window {
        jspdf: any;
    }
}

const App: React.FC = () => {
    const [activeTab, setActiveTab] = useState<Tab>(Tab.Portada);
    const [isLoading, setIsLoading] = useState(false);
    const [socios, setSocios] = useState<Socio[]>([]);
    const [socioCounter, setSocioCounter] = useState(0);

    const [coopData, setCoopData] = useState<CoopData>({
        coopName: '',
        coopAddress: '',
        coopObject: '',
        coopStatutes: '',
        coopResponsibility: 'Limitada',
        certValue: 1000,
    });
    
    // Load state from localStorage on initial render
    useEffect(() => {
        try {
            const savedCoopData = localStorage.getItem('coopData');
            const savedSocios = localStorage.getItem('socios');
            
            if (savedCoopData) {
                // Make sure to merge with default state to avoid missing new fields
                const parsedData = JSON.parse(savedCoopData);
                setCoopData(prev => ({...prev, ...parsedData}));
            }
            if (savedSocios) {
                const parsedSocios: Socio[] = JSON.parse(savedSocios);
                setSocios(parsedSocios);
                // Ensure socioCounter is higher than any existing ID to prevent collisions
                const maxId = parsedSocios.reduce((max, s) => Math.max(max, s.id), 0);
                setSocioCounter(maxId);
            }
        } catch (error) {
            console.error("Failed to load data from localStorage", error);
        }
    }, []);

    // Save state to localStorage whenever it changes
    useEffect(() => {
        try {
            localStorage.setItem('coopData', JSON.stringify(coopData));
            localStorage.setItem('socios', JSON.stringify(socios));
        } catch (error) {
            console.error("Failed to save data to localStorage", error);
        }
    }, [coopData, socios]);


    const handleCoopDataChange = (field: keyof CoopData, value: string | number) => {
        setCoopData(prev => ({ ...prev, [field]: value }));
    };

    const addSocio = (name: string, curp: string) => {
        if (name && curp) {
            const newId = socioCounter + 1;
            setSocioCounter(newId);
            const newSocio: Socio = {
                id: newId,
                name,
                curp,
                rfc: '',
                address: '',
                docs: { ine: null, domicilio: null, curpDoc: null }
            };
            setSocios(prev => [...prev, newSocio]);
        } else {
            alert('Por favor, complete al menos el nombre y CURP.');
        }
    };

    const removeSocio = (id: number) => {
        setSocios(prev => prev.filter(s => s.id !== id));
    };

    const updateSocio = (id: number, field: keyof Omit<Socio, 'id' | 'docs'>, value: string) => {
        setSocios(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
    };
    
    const updateSocioDoc = (id: number, docType: keyof Socio['docs'], fileName: string | null) => {
         setSocios(prev => prev.map(s => s.id === id ? { ...s, docs: {...s.docs, [docType]: fileName} } : s));
    };

    const suggestNames = useCallback(async (idea: string, state: string) => {
        if (!idea.trim()) {
            alert("Por favor, describe tu idea para la cooperativa.");
            return 'Por favor, describe tu idea para la cooperativa.';
        }
        setIsLoading(true);

        const statesWithLaw = ['Ciudad de México', 'Jalisco', 'Hidalgo', 'Puebla', 'Oaxaca', 'Zacatecas', 'Michoacán', 'Veracruz'];
        let stateInfo = '';
        if (state) {
            stateInfo = `La cooperativa estará basada en el estado de ${state}.`;
            if (statesWithLaw.includes(state)) {
                stateInfo += ` Este estado cuenta con una Ley de Fomento a la Economía Social y Solidaria, por lo que el nombre podría reflejar un compromiso social explícito, valores de arraigo local o desarrollo comunitario.`;
            }
        }

        const prompt = `Actúa como un experto en branding y leyes mexicanas para cooperativas. Basado en la siguiente descripción, sugiere 5 nombres creativos y apropiados para una sociedad cooperativa en México. ${stateInfo} Para cada nombre, incluye una versión con la razón social completa (ej. S.C. de R.L. de C.V.) y una breve explicación del porqué es una buena opción.\n\nDescripción: "${idea}"`;
        
        try {
            return await generateContent(prompt);
        } catch (error) {
            console.error("Error suggesting names:", error);
            return "Error al contactar la IA.";
        } finally {
            setIsLoading(false);
        }
    }, []);

    const generateObject = useCallback(async (idea: { mainActivity: string, secondaryActivities: string, socialValues: string }) => {
        if (!idea.mainActivity.trim()) {
            alert("Por favor, describe la actividad principal para generar el objeto social.");
            return;
        }
        setIsLoading(true);
        handleCoopDataChange('coopObject', 'Generando objeto social con IA...');
        const prompt = `Actúa como un abogado especialista en derecho cooperativo en México. Con base en la siguiente descripción detallada, redacta un 'Objeto Social' formal y completo para el acta constitutiva de una sociedad cooperativa. El texto debe ser claro, estar listo para ser insertado en un documento legal, y listar las actividades de forma enunciativa mas no limitativa.

        Descripción Detallada:
        - Actividad Principal: "${idea.mainActivity}"
        - Actividades Secundarias o Complementarias: "${idea.secondaryActivities}"
        - Valores y Enfoque Social (si los hay): "${idea.socialValues}"
    
        Genera un objeto social que integre estos puntos de manera coherente y profesional.`;
        try {
            const result = await generateContent(prompt);
            handleCoopDataChange('coopObject', result);
        } catch (error) {
            console.error("Error generating object:", error);
            handleCoopDataChange('coopObject', "Error al generar el objeto social.");
        } finally {
            setIsLoading(false);
        }
    }, []);

    const generateStatutes = useCallback(async () => {
        const { coopName, coopAddress, coopObject, coopResponsibility } = coopData;
        if (!coopName || !coopAddress || !coopObject) {
            alert("Por favor, complete al menos la Denominación, Domicilio y Objeto Social antes de generar los estatutos.");
            return;
        }
        setIsLoading(true);
        handleCoopDataChange('coopStatutes', 'Generando estatutos con IA...');

        const prompt = `Actúa como un abogado experto en derecho cooperativo mexicano, especializado en la Ley General de Sociedades Cooperativas (LGSC).

Basado en la siguiente información, redacta un borrador completo y formal de los ESTATUTOS SOCIALES para una nueva sociedad cooperativa. El borrador debe estar listo para ser incluido en un acta constitutiva y ser protocolizado.

Información de la Cooperativa:
- Denominación Social: "${coopName}"
- Domicilio Social: "${coopAddress}"
- Objeto Social Principal: "${coopObject}"
- Régimen de Responsabilidad: "${coopResponsibility}"
- Número de Socios Fundadores: ${socios.length}

Requisitos de los Estatutos:
El documento debe estar estructurado en Capítulos y Artículos, cubriendo de manera clara y concisa los siguientes puntos, de acuerdo con la LGSC:

1.  **CAPÍTULO PRIMERO: DE LA DENOMINACIÓN, DOMICILIO, DURACIÓN Y OBJETO.** (Ya proporcionados, solo formalízalos en los artículos correspondientes).
2.  **CAPÍTULO SEGUNDO: DEL CAPITAL SOCIAL Y LOS CERTIFICADOS DE APORTACIÓN.** (Define el capital como variable y establece el valor de los certificados iniciales).
3.  **CAPÍTULO TERCERO: DE LOS SOCIOS.** (Incluye requisitos para admisión, derechos, obligaciones, y causales de exclusión y el procedimiento a seguir).
4.  **CAPÍTULO CUARTO: DE LOS ÓRGANOS SOCIALES.** (Describe la estructura, integración y facultades de: La Asamblea General, El Consejo de Administración, y El Consejo de Vigilancia. Para los consejos, especifica el número de miembros, que debe ser coherente con el número de socios fundadores, y la duración de sus cargos).
5.  **CAPÍTULO QUINTO: DE LOS FONDOS SOCIALES.** (Estipula la creación de los fondos obligatorios: Reserva, Previsión Social y Educación Cooperativa, y el porcentaje mínimo de los rendimientos a destinar a cada uno según la ley).
6.  **CAPÍTULO SEXTO: DEL EJERCICIO SOCIAL Y LOS RENDIMIENTOS.** (Define la duración del ejercicio social y cómo se distribuirán los rendimientos).
7.  **CAPÍTULO SÉPTIMO: DE LA DISOLUCIÓN Y LIQUIDACIÓN.** (Menciona las causas de disolución y el procedimiento básico para la liquidación de la sociedad).

El tono debe ser formal, legal y preciso. Cada artículo debe ser claro y funcional. No incluyas el título "ESTATUTOS SOCIALES" al principio, empieza directamente con "CAPÍTULO PRIMERO...".`;

        try {
            const result = await generateContent(prompt);
            handleCoopDataChange('coopStatutes', result);
        } catch (error) {
            console.error("Error generating statutes:", error);
            handleCoopDataChange('coopStatutes', "Error al generar los estatutos.");
        } finally {
            setIsLoading(false);
        }
    }, [coopData, socios.length]);
    
    const downloadTxt = (content: string, filename: string) => { 
        if (!content || content.includes('Llene los campos')) { 
            alert("Por favor, llene los campos del formulario para generar el documento antes de descargar."); 
            return; 
        }
        const blob = new Blob([content], { type: 'text/plain' });
        const anchor = document.createElement('a');
        anchor.download = `${filename}.txt`;
        anchor.href = window.URL.createObjectURL(blob);
        anchor.click();
        window.URL.revokeObjectURL(anchor.href);
    };

    const downloadPDF = (content: string, filename: string, title: string) => {
        if (title === 'Acta_Constitutiva_Borrador' && (!content || content.includes('Llene los campos'))) {
            alert("Por favor, llene los campos del formulario para generar el documento antes de descargar.");
            return;
        }
    
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: 'p',
            unit: 'mm',
            format: 'a4'
        });
        
        const pageW = doc.internal.pageSize.getWidth();
        const margin = 15;
        const contentW = pageW - (margin * 2);
        let yPos = margin;
    
        // --- Header ---
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(14);
        doc.text(title.replace(/_/g, ' '), pageW / 2, yPos, { align: 'center' });
        yPos += 10;
        doc.setLineWidth(0.5);
        doc.line(margin, yPos, pageW - margin, yPos); // Horizontal line
        yPos += 10;
    
        // --- Content ---
        doc.setFont('Courier', 'normal');
        doc.setFontSize(9);
        const lines = doc.splitTextToSize(content, contentW);
        
        const pageH = doc.internal.pageSize.getHeight();
    
        let pageNum = 1;
        const addPageNumber = () => {
            doc.setFont('Helvetica', 'normal');
            doc.setFontSize(8);
            doc.text(`Página ${pageNum}`, pageW - margin, pageH - 10, { align: 'right' });
        };
    
        addPageNumber();
    
        for (let i = 0; i < lines.length; i++) {
            // Check if content fits on page, approx 4mm per line
            if (yPos + 4 > pageH - margin) { 
                doc.addPage();
                pageNum++;
                yPos = margin;
                addPageNumber();
            }
            doc.text(lines[i], margin, yPos);
            yPos += 4;
        }
    
        doc.save(`${filename}.pdf`);
    };
    
    const generateAcuse = (socioId: number) => {
        const socio = socios.find(s => s.id === socioId);
        if (!socio) return;
    
        const { jsPDF } = window.jspdf;
        // Explicitly set A4 paper size and units in mm for better control
        const doc = new jsPDF({
            orientation: 'p',
            unit: 'mm',
            format: 'a4'
        });
    
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 20; // 20mm margin
        const contentW = pageW - (margin * 2);
        const center = pageW / 2;
        let yPos = margin;
    
        // --- Header ---
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(16);
        doc.text(coopData.coopName || "Nombre de la Cooperativa (en formación)", center, yPos, { align: 'center' });
        yPos += 10;
        
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(coopData.coopAddress || "Domicilio de la Cooperativa", center, yPos, { align: 'center' });
        yPos += 15;
    
        // --- Title ---
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(14);
        doc.text("ACUSE DE RECIBO DE DOCUMENTACIÓN Y APORTACIÓN", center, yPos, { align: 'center' });
        yPos += 15;
    
        // --- Date ---
        const today = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(11);
        doc.text(`Lugar y Fecha: ${coopData.coopAddress || '[Lugar]'}, a ${today}`, pageW - margin, yPos, { align: 'right' });
        yPos += 20;
    
        // --- Body ---
        const bodyText1 = `Por medio de la presente, se hace constar que se han recibido del C. aspirante a socio:`;
        doc.text(bodyText1, margin, yPos);
        yPos += 10;
        
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(12);
        doc.text(socio.name.toUpperCase(), center, yPos, { align: 'center' });
        yPos += 15;
        
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(11);
        doc.text("La siguiente documentación para su expediente de ingreso:", margin, yPos);
        yPos += 10;
    
        // --- Document List ---
        doc.setFont('Courier', 'normal');
        doc.setFontSize(10);
        const docList = [
            { label: 'Identificación Oficial (INE)', doc: socio.docs.ine },
            { label: 'Comprobante de Domicilio', doc: socio.docs.domicilio },
            { label: 'Documento CURP', doc: socio.docs.curpDoc },
        ];
    
        docList.forEach(item => {
            if (item.doc) {
                doc.text(`[✓] ${item.label}: ${item.doc}`, margin + 10, yPos);
                yPos += 6;
            } else {
                doc.text(`[ ] ${item.label}: (Pendiente)`, margin + 10, yPos);
                yPos += 6;
            }
        });
        
        if (!docList.some(item => item.doc)) {
            yPos += 4;
            doc.setFont('Helvetica', 'italic');
            doc.text("Ningún documento ha sido cargado aún.", margin + 10, yPos);
            yPos += 6;
        }
        yPos += 15;
    
        // --- Aportación ---
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(11);
        const aportacionValue = parseFloat(String(coopData.certValue)) || 0;
        const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(aportacionValue);
        const aportacionText = `Asimismo, se recibe la cantidad de ${currency} (${(aportacionValue).toFixed(2)} M.N.) por concepto de Aportación Inicial al Capital Social, correspondiente a la suscripción de un (1) certificado de aportación.`;
        const splitAportacionText = doc.splitTextToSize(aportacionText, contentW);
        doc.text(splitAportacionText, margin, yPos);
        yPos += (splitAportacionText.length * 5) + 10;
    
        // --- Footer Text ---
        const footerText = "El presente acuse no constituye la aceptación como socio, la cual está sujeta a la aprobación de la Asamblea General de la Cooperativa.";
        doc.setFontSize(9);
        doc.setFont('Helvetica', 'italic');
        doc.text(footerText, center, pageH - margin - 30, { align: 'center', maxWidth: contentW });
    
        // --- Signature Lines ---
        const signY = pageH - margin - 50;
        // Socio
        doc.line(margin + 10, signY, margin + 80, signY);
        doc.setFontSize(10);
        doc.setFont('Helvetica', 'normal');
        doc.text("C. " + socio.name, margin + 45, signY + 5, { align: 'center' });
        doc.text("Firma del Aspirante", margin + 45, signY + 10, { align: 'center' });
    
        // Recibe
        doc.line(pageW - margin - 80, signY, pageW - margin - 10, signY);
        doc.text("Por la Cooperativa", pageW - margin - 45, signY + 5, { align: 'center' });
        doc.text("Recibe (Nombre y Firma)", pageW - margin - 45, signY + 10, { align: 'center' });
    
    
        doc.save(`Acuse_Recibo_${socio.name.replace(/\s/g, '_')}.pdf`);
    };

    const downloadTemplate = (templateName: keyof typeof TEMPLATES) => {
        downloadTxt(TEMPLATES[templateName], templateName);
    };

    const renderTabContent = () => {
        switch (activeTab) {
            case Tab.Portada: return <PortadaTab />;
            case Tab.Concepto: return <ConceptoTab />;
            case Tab.Pasos: return <PasosTab coopData={coopData} socios={socios} setActiveTab={setActiveTab} />;
            case Tab.PrimerosPasos: return <HerramientasIATab suggestNames={suggestNames} />;
            case Tab.Gestion: return <GestionTab 
                                        coopData={coopData}
                                        onCoopDataChange={handleCoopDataChange}
                                        generateObject={generateObject}
                                        generateStatutes={generateStatutes}
                                        socios={socios}
                                        onAddSocio={addSocio}
                                        onRemoveSocio={removeSocio}
                                        onUpdateSocio={updateSocio}
                                        onUpdateSocioDoc={updateSocioDoc}
                                        onGenerateAcuse={generateAcuse}
                                        onDownloadTxt={downloadTxt}
                                        onDownloadPDF={downloadPDF}
                                      />;
            case Tab.Formatos: return <FormatosTab onDownloadTemplate={downloadTemplate} />;
            case Tab.Legal: return <LegalTab onDownloadPDF={downloadPDF} />;
            case Tab.Contacto: return <ContactoTab />;
            default: return <PortadaTab />;
        }
    };

    return (
        <>
            <LoadingOverlay isLoading={isLoading} />
            <Header />
            <main className="container mx-auto px-6 py-8">
                <Tabs activeTab={activeTab} setActiveTab={setActiveTab} />
                <div className="mt-8">
                    {renderTabContent()}
                </div>
            </main>
            <Footer />
        </>
    );
};

export default App;