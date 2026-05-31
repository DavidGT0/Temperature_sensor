import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Brush } from 'recharts';

export default function SensorChart({ data, filterType }) {
    
    const titles = {
        day: 'מגמה ביממה האחרונה 📊',
        week: 'מגמה בשבוע האחרון 📊',
        month: 'מגמה בחודש האחרון 📊',
        custom: 'מגמה בטווח הנבחר 📊'
    };
    
    const chartTitle = titles[filterType] || 'מגמה כללית 📊';

    return (
        <div className="chart-section">
            <h2 style={{ textAlign: 'center', marginBottom: '20px' }}>{chartTitle}</h2>
            
            <div style={{ width: '100%', height: 400 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 10, right: 20, bottom: 5, left: 0 }}>
                        <CartesianGrid stroke="#333a4d" strokeDasharray="5 5" />
                        <XAxis dataKey="time" stroke="#a0aec0" />
                        <YAxis stroke="#a0aec0" domain={['dataMin - 2', 'dataMax + 2']} />
                        <Tooltip contentStyle={{ backgroundColor: '#1a202c', borderColor: '#4a5568', color: '#fff' }} />
                        
                        <Line type="monotone" dataKey="temperature" stroke="#ff4757" strokeWidth={3} dot={{ r: 2 }} name="טמפרטורה (°C)" />
                        <Line type="monotone" dataKey="humidity" stroke="#2ed573" strokeWidth={3} dot={{ r: 2 }} name="לחות (%)" />
                        
                        {data.length > 20 && (
                            <Brush
                                dataKey="time"
                                height={30}
                                stroke="#38bdf8"
                                fill="#0f172a"
                                tickFormatter={() => ''}
                            />
                        )}
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}