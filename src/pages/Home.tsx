import { 
  IonContent, 
  IonHeader, 
  IonPage, 
  IonTitle, 
  IonToolbar, 
  IonButton, 
  IonLoading,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonRange, 
  IonItem, 
  IonLabel
} from '@ionic/react';
import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useWebR } from '../context/WebRContext';

// FIX: Imports must be at the top level of the file!
// If you haven't created this file yet, comment out this line and the runExternalScript function.
import analysisScript from '../scripts/analysis.R?raw';

const Home: React.FC = () => {
  const { webR, initialized } = useWebR();
  
  // --- STATE FOR EXAMPLE 1 & 2 & 3 (Static Tasks) ---
  const [result, setResult] = useState<number | null>(null);
  const [numbers, setNumbers] = useState<number[]>([]); 
  const [plotUrl, setPlotUrl] = useState<string | null>(null);
  const [externalResult, setExternalResult] = useState<{ mean: number, sum: number } | null>(null);

  // --- STATE FOR EXAMPLE 4 (Interactive Dashboard) ---
  const [numPoints, setNumPoints] = useState<number>(500);
  const [meanValue, setMeanValue] = useState<number>(0);
  const [chartData, setChartData] = useState<any[]>([]);

  // ==========================================
  // EXAMPLE 1: Simple Calculation
  // ==========================================
  const runAnalysis = async () => {
    const shelter = await webR.evalR(`
      nums <- sample(1:100, 5)
      c(mean(nums), nums)
    `);
    
    const output = await shelter.toJs();
    const data = output.values as number[];
    
    setResult(data[0]);       
    setNumbers(data.slice(1));  
  };

  // ==========================================
  // EXAMPLE 2: Generating a Static Plot
  // ==========================================
  const drawPlot = async () => {
    await webR.evalRVoid(`
      png(filename='/tmp/myplot.png', width=400, height=400)
      x <- rnorm(100)
      y <- x + rnorm(100, sd=0.5)
      plot(x, y, 
           main="WebR Scatter Plot", 
           col="#3880ff", 
           pch=19, 
           xlab="X Axis", 
           ylab="Y Axis")
      dev.off()
    `);
    const fileData = await webR.FS.readFile('/tmp/myplot.png');
    const blob = new Blob([fileData], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    setPlotUrl(url);
  };

  // ==========================================
  // EXAMPLE 3: Running an External R Script
  // ==========================================
  const runExternalScript = async () => {
    try {
      const shelter = await webR.evalR(analysisScript);
      const output = await shelter.toJs();
      
      // Because R returned c(mean, sum), output.values is just [30, 150]
      // The 0th index is the mean, the 1st index is the sum
      setExternalResult({
        mean: output.values[0] as number,
        sum: output.values[1] as number
      });
      
    } catch (error) {
      console.error("Error running script:", error);
    }
  };

  // ==========================================
  // EXAMPLE 4: Interactive "Shiny-like" Reactivity
  // ==========================================
  useEffect(() => {
    if (!initialized) return;

    const generateData = async () => {
      const shelter = await new webR.Shelter();
      
      try {
        const rCode = `
          data <- rnorm(n = ${numPoints}, mean = ${meanValue}, sd = 1)
          h <- hist(data, breaks = 15, plot = FALSE)
          data.frame(mids = round(h$mids, 2), counts = h$counts)
        `;
        
        const result = await shelter.evalR(rCode);
        const jsData = await result.toJs();
        
        const mids = jsData.values[0].values;
        const counts = jsData.values[1].values;

        const formattedData = mids.map((mid: number, index: number) => ({
          mid: mid,
          count: counts[index]
        }));

        setChartData(formattedData);
      } finally {
        await shelter.purge(); 
      }
    };

    generateData();
  }, [numPoints, meanValue, initialized, webR]);

  // ==========================================
  // RENDER UI
  // ==========================================
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Ionic + WebR Engine</IonTitle>
        </IonToolbar>
      </IonHeader>
      
      <IonContent className="ion-padding">
        <IonLoading isOpen={!initialized} message="Starting R WebAssembly..." />
        
        {/* --- SECTION 1 & 3: Calculations --- */}
        <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
          
          <IonCard style={{ flex: '1 1 300px' }}>
            <IonCardHeader>
              <IonCardTitle>1. Inline Data Calc</IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              <IonButton onClick={runAnalysis} disabled={!initialized} expand="block">
                Calculate Random Mean
              </IonButton>
              {result !== null && (
                <div style={{ textAlign: 'center', marginTop: '15px' }}>
                  <p><strong>Numbers:</strong> {numbers.join(', ')}</p>
                  <h2><strong>Mean: {result}</strong></h2>
                </div>
              )}
            </IonCardContent>
          </IonCard>

          <IonCard style={{ flex: '1 1 300px' }}>
            <IonCardHeader>
              <IonCardTitle>3. External Script</IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              <IonButton onClick={runExternalScript} disabled={!initialized} expand="block" color="secondary">
                Run analysis.R
              </IonButton>
              {externalResult && (
                <div style={{ textAlign: 'center', marginTop: '15px' }}>
                  <p><strong>Sum:</strong> {externalResult.sum}</p>
                  <h2><strong>Mean: {externalResult.mean}</strong></h2>
                </div>
              )}
            </IonCardContent>
          </IonCard>

        </div>

        {/* --- SECTION 2: Static PNG Plot --- */}
        <IonCard>
          <IonCardHeader>
            <IonCardTitle>2. Static R Plotting (PNG)</IonCardTitle>
          </IonCardHeader>
          <IonCardContent style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <IonButton onClick={drawPlot} disabled={!initialized} expand="block" style={{ width: '100%', marginBottom: '15px' }}>
              Generate Base R Plot
            </IonButton>
            {plotUrl && (
              <img 
                src={plotUrl} 
                alt="R Plot" 
                style={{ maxWidth: '100%', height: 'auto', border: '1px solid #ddd', borderRadius: '8px' }} 
              />
            )}
          </IonCardContent>
        </IonCard>

        {/* --- SECTION 4: Interactive Dashboard --- */}
        <IonCard>
          <IonCardHeader>
            <IonCardTitle>4. Interactive Dashboard (React UI + R Engine)</IonCardTitle>
          </IonCardHeader>
          <IonCardContent>
            
            <IonItem lines="none">
              <IonLabel position="stacked">Number of Observations (n): {numPoints}</IonLabel>
              <IonRange 
                min={10} 
                max={2000} 
                step={10} 
                value={numPoints} 
                onIonInput={(e) => setNumPoints(e.detail.value as number)} 
              />
            </IonItem>

            <IonItem lines="none">
              <IonLabel position="stacked">Mean: {meanValue}</IonLabel>
              <IonRange 
                min={-5} 
                max={5} 
                step={0.5} 
                value={meanValue} 
                onIonInput={(e) => setMeanValue(e.detail.value as number)} 
              />
            </IonItem>

            {chartData.length > 0 ? (
              <div style={{ height: '300px', width: '100%', marginTop: '20px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="mid" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3880ff" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p style={{ textAlign: 'center', marginTop: '20px' }}>Calculating histogram...</p>
            )}

          </IonCardContent>
        </IonCard>

      </IonContent>
    </IonPage>
  );
};

export default Home;
