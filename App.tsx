import React, { useState } from 'react';
import FileUpload from './components/FileUpload';
import AnalysisView from './components/AnalysisView';
import { EDAResult, AIAnalysis } from './types';
import { parseCSV, performEDA } from './services/dataService';
import { generateAIInsights } from './services/geminiService';
import { RotateCcw } from 'lucide-react';

const App: React.FC = () => {
  const [data, setData] = useState<EDAResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingAI, setLoadingAI] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [aiInsights, setAiInsights] = useState<AIAnalysis | null>(null);

  const handleFileSelect = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      // 1. Parse Data
      const rawData = await parseCSV(file);
      
      // 2. Client-side Analysis
      const result = performEDA(rawData);
      
      setData(result);
    } catch (err) {
      console.error(err);
      setError("Failed to process CSV file. Please check the format.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateReport = async () => {
    if (!data) return;
    setLoadingAI(true);
    try {
      const insights = await generateAIInsights(data);
      setAiInsights(insights);
    } catch (err) {
      console.error(err);
      setError("Failed to generate AI report.");
    } finally {
        setLoadingAI(false);
    }
  };

  const reset = () => {
    setData(null);
    setAiInsights(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
        {/* Navigation / Header */}
        <nav className="bg-white border-b border-slate-200 px-4 md:px-8 py-4 flex items-center justify-between sticky top-0 z-50">
            <div className="flex items-center gap-2">
                <div className="bg-brand-600 w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold">I</div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">InsightFlow <span className="text-brand-600">EDA</span></h1>
            </div>
            {data && (
                <button 
                    onClick={reset}
                    className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors"
                >
                    <RotateCcw className="w-4 h-4" /> Start Over
                </button>
            )}
        </nav>

        {/* Main Content */}
        <main>
            {error && (
                <div className="max-w-2xl mx-auto mt-6 p-4 bg-red-100 text-red-700 rounded-lg text-center">
                    {error}
                </div>
            )}

            {!data && !loading && (
                <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
                    <div className="text-center mb-10 max-w-2xl">
                        <h2 className="text-4xl font-extrabold text-slate-900 mb-4">Unlock insights from your data instantly.</h2>
                        <p className="text-lg text-slate-600">
                            Upload your CSV file for immediate Exploratory Data Analysis. 
                            Get summary statistics, visualizations, and AI-powered recommendations running entirely in your browser.
                        </p>
                    </div>
                    <FileUpload onFileSelect={handleFileSelect} />
                </div>
            )}

            {loading && (
                <div className="flex flex-col items-center justify-center min-h-[60vh]">
                    <div className="w-12 h-12 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-600 font-medium">Processing your data...</p>
                </div>
            )}

            {data && !loading && (
                <AnalysisView 
                    data={data} 
                    aiInsights={aiInsights}
                    onGenerateReport={handleGenerateReport}
                    loadingAI={loadingAI}
                />
            )}
        </main>
    </div>
  );
};

export default App;
