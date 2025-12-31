import React, { useState } from 'react';
import {NrqlQuery, Button, TextField, Tabs, TabsItem, Spinner, HeadingText, AreaChart, PieChart, BillboardChart, Dropdown, DropdownItem, Toast, AccountStorageMutation, AccountStorageQuery, Card, CardHeader, Grid, GridItem, navigation, LineChart, Icon} from 'nr1';
import Configurator from '../../components/Configurator';
import defaultConfig from "../defaults.json";
import ConfigForm from "./components/ConfigForm";
import Editor from "react-simple-code-editor";
import NerdletUUID from "../../nr1.json"
import { highlight, languages } from 'prismjs/components/prism-core';
import 'prismjs/components/prism-clike';
import 'prismjs/components/prism-javascript';
import 'prismjs/themes/prism.css'; //Example style, you can use another
import {CopyToClipboard} from 'react-copy-to-clipboard';



function ConfiguratorSimpleNerdlet() {



  const accountId = 0 //put your account id for storing config here!



  const MAX_DISPATCHES_TO_DISPLAY = 50
  const [config, setConfig] = useState(false);
  const [chosenSchema, setChosenSchema] = useState(null);
  const [currentConfig, setCurrentConfig] = useState(null);
  const [showTools, setshowTools] = useState(false);
  const [showSnippet, setShowSnippet] = useState(false);
  const [actualDataWindowScaling, setActualDataWindowScaling] = useState(2);
  const [code, setCode] = React.useState(
    `// loading code snippet....`
  );
  const [extractorQuery, setExtractorQuery] = useState("select count(*) as value from Public_APICall since 15 minutes ago until 5 minutes ago timeseries max");
  const [submittedExtractorQuery, setSubmittedExtractorQuery] = useState(extractorQuery);

  let nerdpackUUID = NerdletUUID.id ? NerdletUUID.id : "your-nerdlet-id"

  const collectionName='DeliaSignalConfigurator'
  const schema = {
      "type": "object",
      "properties": {
        "schemas": {
          "type":"array",
          "title":"Schemas",
          "items": {
            "type": "object",
            "properties": {
              "name": {             
                  "type": "string",
                  "title": "Config name"
              },
              "id": {                
                "type": "string",
                "title": "Config ID"
              }
            }
          }
        }
      }
  }
 
  const signalEditorSchema={
    "type": "object", 
    "properties" : {
        "configuration": {
            "type": "array",
            "title": "Signal Configuration",
            "items" : {
                "type": "object",
                "properties" : {
                    "metrics_url": {
                        "type": "string",
                        "title": "Metrics URL",
                        "default": "https://metric-api.newrelic.com/metric/v1"
                    },
                    "metric_name": {
                        "type": "string",
                        "title": "Metric name" ,
                        "default": "signal1"
                    },
                    "dispatch_frequency": {
                        "type": "number",
                        "title": "Dispatch frequency",
                        "description": "How often to send accumulated data to New Relic in seconds. e.g. 60 = once per minute",
                        "default": 60
                    },
                    "dispatch_latency": {
                      "type": "number",
                      "title": "Dispatch latency",
                      "description": "Number of seconds latency to introduce in seconds",
                      "default": 0
                   },
                    "stage_config": {
                        "type": "array",
                        "title": "Metric Stage Configuration",
                        "items": {
                            "type": "object",
                            "title": "Stage",
                            "anyOf": [
                              {
                                title: "Manually configured",
                                "properties": {
                                  "name": {
                                      "type": "string",
                                      "title": "Stage name",
                                      "default": "Stage One"
                                  },
                                  
     
                                  "duration": {
                                      "type": "number",
                                      "title": "Duration in seconds",
                                      "default": 60*5
                                  }
                                  ,
                                  "frequency": {
                                      "type": "number",
                                      "title": "Metrics per minute",
                                      "default": 60
                                  }
                                  ,
                                  "low": {
                                      "type": "number",
                                      "title": "Low value",
                                      "default": 1
                                  },
                                  "high": {
                                      "type": "number",
                                      "title": "High value",
                                      "default" : 5
                                  },
                                  
                                  "los": {
                                      "type": "number",
                                      "title": "Signal loss %",
                                      "default": 0
                                  }
                              }
                            },
                            {
                              title: "Configured with data",
                              "properties": {
                                "sparse_name": {
                                    "type": "string",
                                    "title": "Stage name",
                                    "default": "Data Stage"
                                } ,
                                "sparse_resample": {
                                  "type": "number",
                                  "title": "Resample rate",
                                  "default" : 0,
                                  "description": "Specify the desired resampled frequency of metrics desired. e.g '5' means 1 metric every 5 seconds. 0 for no resampling."
                              },
                              "sparse_resample_method": {
                                "type": "string",
                                "title": "Resample interpolation method",
                                "description": "Choose how synthesised values are determined.",
                                "default" :'linear',
                                "enum": [
                                  'linear',
                                  'quadratic',
                                  'barycentric'
                                ]
                            },
                            "sparse_reverse": {
                              "type": "boolean",
                              "title": "Reverse data",
                              "default": false
                          },
                                "sparse_data": {
                                    "type": "string",
                                    "title": "Data"
                                }
                            }
                          }
                          ]
                        }

                        
                    }
                }
            }
        }
    }
  }


  const getStageColor= (idx) => {
    const colours= ['#b80058','#008cf9', '#00bbad' , '#00c6f8', '#d163e6', '#b24502', '#5954d6', '#00a76c']
    return colours[idx % colours.length]
  } 
  const buildSchemaSelector = ()=> {
      //determine title of dropdown
      let dropDownTitle="Select..."
      if(chosenSchema) {
        dropDownTitle=chosenSchema.name
      }

      //build dropdown values
      let schemaOptions=[]
      if(config.schemas) {
        schemaOptions=config.schemas.map((schema,idx)=>{             //iterate over each chart in the config and draw to screen
              return(<DropdownItem onClick={(evt) => { schemaSelected(schema);}}>{schema.name}</DropdownItem>)
          })
      }
     return <Dropdown label="Choose signal group:" title={dropDownTitle}>{schemaOptions}</Dropdown>
  }

  const schemaSelected = (schema) => {
    setChosenSchema(schema);
    let conf = loadConfiguration(schema.id);
    setCurrentConfig(conf)
  }

  const loadConfiguration = (id) => {
    setCurrentConfig(null)
    AccountStorageQuery.query({
      accountId: accountId,
      collection: collectionName,
      documentId: id,
    }).then(({ data }) => { if(data == null) {setCurrentConfig("");} else {setCurrentConfig(JSON.parse(data.config));} });
    setCode(`#env_file configuration

NEWRELIC_PACKAGE_UUID="${nerdpackUUID}"
NEWRELIC_DOCUMENT_ID="${id}"
NEWRELIC_ACCOUNT_ID="${accountId}"
NEWRELIC_API_KEY="INGEST_KEY_HERE"
NEWRELIC_USER_KEY="USER_KEY_HERE " 
` )
  }

  const saveConfig = (data) => {
    setCurrentConfig(data)
    AccountStorageMutation.mutate({
      accountId: accountId,
      actionType: AccountStorageMutation.ACTION_TYPE.WRITE_DOCUMENT,
      collection: collectionName,
      documentId: chosenSchema.id,
      document: {
        config: JSON.stringify(data)
      },
    }).then(()=>{
      Toast.showToast({
        title: `Data saved for configuration ${chosenSchema.name}`,
        type: Toast.TYPE.NORMAL,
    });
    });
  }

  
  const generateRandomMetricValue = (low,high) => {
    if (low != high){
        const rnd = Math.random() * (high - low) + low;
        return rnd.toFixed(2)
    } else {
      return low
    }
  }

  const chartSignal = (signal,duration,dispatchFrequency,start_time_unix) => {
    //convert data into linechart data format
    let chartData = signal.map((stage,idx) => {
      return {
        metadata: {
          id: `series-${idx}`,
          name: stage.stageName,
          color: getStageColor(idx),
          viz: 'main',
          units_data: {
            x: 'TIMESTAMP',
            y: 'UNKNOWN',
          },
        },
        data: stage.data.map((metric)=>{
          return {
            x: metric.timestamp *1000,
            y: metric.value
          }
        })
      }

    })

    if(signal[0] && signal[0].data) {

      
      let numberDispatches = duration/dispatchFrequency
      if(numberDispatches < MAX_DISPATCHES_TO_DISPLAY) { // no point showing dispatches if there are lots
        let dispatchData=[]
        for (let i=0; i<numberDispatches; i++) {
          let time = (start_time_unix + (i*dispatchFrequency)) * 1000
          dispatchData.push({x0:time, x1: time })
        }
  
      chartData.push({
        metadata: {
          id: 'events',
          name: 'Dispatch',
          color: 'silver',
          viz: 'event',
        },
        data: dispatchData
      })
      }

  }

    return <LineChart data={chartData} fullWidth />;
  }

  const generateSignal = (signalConfig) => {

    let signal = [];
    let start_offset = 0;
    const start_time_unix = Math.floor(Date.now() / 1000)
    if(signalConfig.stage_config && signalConfig.stage_config.length > 0 ) {
      signalConfig.stage_config.forEach((stageConfig)=>{

      if(stageConfig.sparse_name ) {
        //generate stage signal from sparse data supplied
        if(stageConfig.sparse_data && stageConfig.sparse_data.length > 0 ) {
          try {
            const sparse_data_input = JSON.parse(stageConfig.sparse_data)
            let sparse_duration=0
            let lastTimestamp=sparse_data_input[sparse_data_input.length-1].timestamp
            const convertedData = sparse_data_input.map((metric)=>{
              sparse_duration =  metric.timestamp
              if(stageConfig.sparse_reverse===true) {
                return {
                  "value":metric.value,
                  "timestamp": start_time_unix + start_offset + (lastTimestamp-metric.timestamp)
                }
              } else {
                return {
                  "value":metric.value,
                  "timestamp": start_time_unix + start_offset + metric.timestamp
                }
              }
            })


            start_offset+=sparse_duration
            let sampling= stageConfig.sparse_resample == 0 ? "" : ` *(${stageConfig.sparse_resample}s)`
            signal.push({stageName: stageConfig.sparse_name+sampling, data: convertedData})
          } catch {
            console.error("Error. Sparse data supplied was not valid JSON",stageConfig.sparse_data)
          }
        }

      } else {
        //generate stage signal from config
        const metrics_per_second = stageConfig.frequency/60; //convert metrics per minute to per second
        const number_metrics = stageConfig.duration * metrics_per_second;
        const seconds = stageConfig.duration / number_metrics;

        let duration = number_metrics * seconds;
        let current_metric=0;
        let metric_data=[];

        let offset=0
        while ( (current_metric * seconds ) < duration) {
          const nullData = false;
          if( stageConfig.los  > 0 ) {
              let rnd = generateRandomMetricValue(0, 100) 
              if(rnd <= stageConfig.los) {
                nullData = true
              }
          }
                  

          offset = start_offset + (current_metric*seconds)
          if (nullData === false ) { //if null data then simulate loss of data
              let metric_payload = { 
              "value":generateRandomMetricValue(stageConfig.low,stageConfig.high),
              "size": seconds,
              "timestamp": start_time_unix + offset
              }
              metric_data.push(metric_payload)
          }
          current_metric++        
        }  
        signal.push({stageName: stageConfig.name, data: metric_data})
        start_offset=offset+seconds;
      }
    })
    }
    return {signal: signal, duration: start_offset, start_time_unix: start_time_unix }
  }

 // testing if i need loaded config and edited config!
    const renderForm = () => {
      
      let toolsPanel
      if(showTools) {
        toolsPanel=<div className='codeEditor'>
        <span>Raw JSON configuration (you can edit this but it must be valid JSON):</span>
        <Editor
        className='language-json'
          value={JSON.stringify(currentConfig)}
          onValueChange={code => {
              try { 
                let parsedCode=JSON.parse(code)
                setCurrentConfig(parsedCode)
              } catch {}
            }}
            highlight={code => highlight(code, languages.js)}
          padding={10}
          style={{
            fontFamily: "ui-monospace,SFMono-Regular,SF Mono,Consolas,Liberation Mono,Menlo,monospace",
            fontSize: 12,
          }}
        /> 
        <CopyToClipboard text={JSON.stringify(currentConfig)}>
          <button>Copy JSON to clipboard</button>
        </CopyToClipboard>
        </div>
      }

      let snippetPanel
      if(showSnippet) {
        snippetPanel=<div className='codeEditor'>
        <span>Copy the code snippet below into your env_file.</span>
        <Editor
        className='language-javascript'
          value={code}
          onValueChange={code => setCode(code)}
          highlight={code => highlight(code, languages.js)}
          padding={10}
          style={{
            fontFamily: "ui-monospace,SFMono-Regular,SF Mono,Consolas,Liberation Mono,Menlo,monospace",
            fontSize: 12,
          }}
        /> 
        <CopyToClipboard text={code}>
          <button>Copy code to clipboard</button>
        </CopyToClipboard>
        </div>
      }
      let buttonText= showTools ?  "Hide JSON" : "Show JSON"
      let snippetButtonText= showSnippet ?  "Hide Snippet" : "Show env_file settings"

      if(chosenSchema && currentConfig!== undefined) {
        //  Construct preview blocks
        let previews=null
        if(currentConfig.configuration && currentConfig.configuration.length > 0) {
          previews=currentConfig.configuration.map((signalConfig)=>{
            let signal = generateSignal(signalConfig)
            let signalChart = chartSignal(signal.signal, signal.duration, signalConfig.dispatch_frequency, signal.start_time_unix)

            let stagePreview=null
            if(signalConfig.stage_config && signalConfig.stage_config.length > 1 ) {
              
            } else {
              stagePreview=<>
                <p>No stages have been defined for this signal yet.</p>
              </>
            }


            let pollInterval = signal.duration*actualDataWindowScaling < (3*60) ? 2*1000 : signal.duration*actualDataWindowScaling < 6*60 ? 4*1000 : signal.duration*actualDataWindowScaling < 10*60 ? 8*1000 : 15*1000

            return <>
              <HeadingText type={HeadingText.TYPE.HEADING_1}> {signalConfig.metric_name}</HeadingText>
              <p>
                <strong>Data dispatch frequency:</strong> {signalConfig.dispatch_frequency >= 60*5 ? (signalConfig.dispatch_frequency/60).toFixed(2)+' minutes' : signalConfig.dispatch_frequency+ ' seconds'}
              </p>
              <p>
                <strong>Signal duration:</strong> {signal.duration >=60*5 ? (signal.duration/60).toFixed(2) + " minutes" : signal.duration + " seconds" } 
              </p>
              <p>
                <strong>Stages:</strong> {signal.signal ? signal.signal.length : 0} 
              </p><br />
              <HeadingText type={HeadingText.TYPE.HEADING_5}><Icon type={Icon.TYPE.DATAVIZ__DATAVIZ__CHART__A_EDIT} /> Data model:</HeadingText>
              {signalChart}
              <br />
              <HeadingText type={HeadingText.TYPE.HEADING_5}><Icon type={Icon.TYPE.DATAVIZ__DATAVIZ__LINE_CHART} /> Actual received data:</HeadingText>

                <Dropdown title={`Display ${actualDataWindowScaling}x signal window (${signal.duration*actualDataWindowScaling >=60*5 ? ((signal.duration*actualDataWindowScaling)/60).toFixed(2) + " minutes" : (signal.duration*actualDataWindowScaling) + " seconds" })` } >
                  { [0.1,0.5,1,2,4,8,20].map((scale)=>{
                     return <DropdownItem onClick={(evt) => setActualDataWindowScaling(scale)} >Show {scale}x</DropdownItem>
                  }) }                
                </Dropdown>
              <NrqlQuery
                  accountIds={[accountId]}
                //  pollInterval={NrqlQuery.AUTO_POLL_INTERVAL}
                pollInterval={pollInterval}
                  query={`select latest(${signalConfig.metric_name}) as signal from Metric timeseries MAX  since ${parseInt(signal.duration*actualDataWindowScaling)} seconds ago where source='signal-generator'`}
                >
                {({ data }) => {
                    let chartData=data
                    let query=`SELECT timestamp, event, conditionName  from NrAiIncident since ${parseInt(signal.duration*actualDataWindowScaling)} seconds ago where tags.signal='${signalConfig.metric_name}' and event in ('open','close') limit max`
  

        

                    return <NrqlQuery
                    // pollInterval={NrqlQuery.AUTO_POLL_INTERVAL}
                    pollInterval={pollInterval}
                    accountIds={[accountId]}
                    query={query}
                    formatType={NrqlQuery.FORMAT_TYPE.RAW}
                    >
                    {({ data }) => {
                      console.log("chartData",chartData)
                      if(chartData && chartData[0] && chartData[0].data && data && data.results && data.results.length > 0) {

                        let eventsData=data.results[0].events

                        let uniqueConditions = [...new Set(eventsData.map(item => item.conditionName))];
                        uniqueConditions=uniqueConditions.sort((a, b) => a.localeCompare(b))
                        console.log("Unique conditions",uniqueConditions)

                          
                        let firstTimestamp=chartData[0].data[0].begin_time
                        let lastTimestamp=chartData[0].data[(chartData[0].data.length-1)].begin_time


                        uniqueConditions.forEach((conditionName, idx)=>{
                          let conditionEvents=eventsData.filter((event)=>{return event.conditionName==conditionName})
                          console.log("conditionEvents",conditionEvents)
                          let incidents=[]
                          let incidentOpen=0                        

                          // we need the events in chronological order
                          let events = conditionEvents.sort((a,b)=>{
                            if(a.timestamp>b.timestamp) { return 1}
                            if(a.timestamp< b.timestamp) { return -1 }
                            return 0
                          })
                          console.log("events",events)
                          events.forEach((incident)=>{
                            if(incident.event=='open') {
                              incidentOpen=incident.timestamp
                            }
                            if(incident.event=='close') {
                              if(incidentOpen==0) {
                                incidentOpen=firstTimestamp //we dont know when it opened, but it opened before our timeseries began
                              }
                              incidents.push({x0: incidentOpen, x1:incident.timestamp})
                              incidentOpen=0
                            }
  
                          })
  
                          //add an incident that closes at the end of the timeseries if we have received an open but not a close.
                          if(incidentOpen!=0) {
                            incidents.push({x0: incidentOpen, x1:lastTimestamp})
                          }
  
                          chartData.push(  {
                            metadata: {
                              id: `incidents-${idx}`,
                              name: conditionName,
                              color: getStageColor(idx),
                              viz: 'event',
                            },
                            data:  incidents
                          })
                        })


                      }



                       return <LineChart accountIds={[accountId]} data={chartData} fullWidth />
                    }} 
                    </NrqlQuery>
                }}
              </NrqlQuery>  
              <p className='conditionTagNote'>To plot incidents for this signal tag your condition with the tag <code>signal:{signalConfig.metric_name}</code></p>            
              <hr />
              
            </>
          })
        }


        return<div> 
          <Grid>
            <GridItem columnSpan={9}>
            <Grid>
          <GridItem columnSpan={2}>
            <Card>
              <CardHeader title="Signal Group" subtitle={chosenSchema.name} />
            </Card>
          </GridItem>
          <GridItem  columnSpan={2}>
            <Card>
              <CardHeader title="DOCUMENT ID" subtitle={chosenSchema.id} />
            </Card>
          </GridItem>
          <GridItem  columnSpan={6}>
            <Card>
              <CardHeader title="PACKAGE UUID" subtitle={nerdpackUUID} />
            </Card>
          </GridItem>
        
        </Grid>

        <Grid>
          <GridItem  columnSpan={10}>
            <div className="formInnerContainer">
              <ConfigForm schema={JSON.stringify(signalEditorSchema)} data={currentConfig} saveHandler={saveConfig} onChange={(data)=>{setCurrentConfig(data)}} uiSchema={
                {
                  configuration: {items: {stage_config: { items: { 
                    sparse_data: {"ui:widget": "textarea" },
                  }}}}
                }
              }/>
              <div className='toolsPanelContainer'>
                <a href="#" onClick={(e)=>{e.preventDefault();  setshowTools(false); setShowSnippet(!showSnippet);}}>{snippetButtonText}</a> | 
                <a href="#" onClick={(e)=>{e.preventDefault(); setShowSnippet(false); setshowTools(!showTools);}}>{buttonText}</a>
                <div className='innerToolsPanelContainer'>
                  {toolsPanel}
                  {snippetPanel}
                </div>
              </div>
            </div>
          </GridItem>
          
        </Grid>
            </GridItem>
            <GridItem  columnSpan={3}>
            {previews}
          </GridItem>
          </Grid>
        

        </div>
      } else if(chosenSchema) {
        return <div className='pleaseSelectConfig'><Spinner inline /> Loading configuration for {chosenSchema.name}</div>
      } else {
        return <div className='pleaseSelectConfig'>Please select a configuration to load above.</div>
      }    
    }

    const extractorTool = () =>{



      return <div className="formInnerContainer">
        <Grid>
            <GridItem columnSpan={9}>
            <TextField value={extractorQuery} onChange={(event)=>{setExtractorQuery(event.target.value)}} style={{width:"100%"}}label="Query" placeholder="select count(*) from Public_APICall" fullwidth/>
           </GridItem>
            <GridItem columnSpan={3}>
              <Button onClick={() => setSubmittedExtractorQuery(extractorQuery)} type={Button.TYPE.PRIMARY}>
                Run Query
              </Button>
            </GridItem>
        </Grid>

            <NrqlQuery
              accountIds={[accountId]}
              query={submittedExtractorQuery}
            >
              {({ data }) => {
                let signalData="Supply a valid query that returns a 'value' field"
                let totalDuration=0;
                if (data) {
                  // change colors to a nice pink.
                  data.forEach(({ metadata }) => (metadata.color = '#F00BA5'));
                  if(data[0] && data[0].data &&  data[0].data[0] && data[0].data[0].value) {
                    let firstTimeStamp = data[0].data[0].begin_time;
                    signalData=data[0].data.map((metric)=>{
                      totalDuration=(metric.begin_time - firstTimeStamp)/1000
                      console.log(totalDuration)
                      return {
                        timestamp: (metric.begin_time - firstTimeStamp) / 1000,
                        value: metric.value
                      }
                    })
                  }
              }

                let dataPanel=<div className='codeEditor'>
     
              <Grid className="gridGap">
                    <GridItem columnSpan={2}>
                    <CopyToClipboard text={JSON.stringify(signalData)}>
                        <button>Copy data to clipboard</button>
                    </CopyToClipboard>
                </GridItem>
                <GridItem columnSpan={2}>
                  {signalData.length} data points, {`${totalDuration > 500 ? (totalDuration/60).toFixed(2)+' minutes': totalDuration+" seconds" }`} duration.
                </GridItem>
               </Grid>


              <Grid className="gridGap">
                <GridItem columnSpan={6}>
                  <Editor
                    className='language-javascript'
                      value={JSON.stringify(signalData)}
                      // onValueChange={code => setCode(code)}
                      highlight={code => highlight(code, languages.js)}
                      padding={10}
                      style={{
                        fontFamily: "ui-monospace,SFMono-Regular,SF Mono,Consolas,Liberation Mono,Menlo,monospace",
                        fontSize: 12,
                        height: "30em"
                      }}
                    /> 
                    </GridItem>
                    </Grid>
                </div>


                return <>
                  <Grid className="gridGap">
                    <GridItem columnSpan={6}>
                      <LineChart data={data} fullWidth />
                     </GridItem>
                  </Grid>
                  {dataPanel}
             
                </>
                
              }}
            </NrqlQuery>


      </div>
    }




        //Some default values if there is no config
        let renderVal=<div className="configLoading"><Spinner inline /> Loading configurations...</div>

        //Hydrate using the config once it has been loaded
        if(config) {

            renderVal= <div className='formEditorContainer'>
               {buildSchemaSelector()}
               {renderForm()}
            </div>
        }

        if (accountId == 0) {
          return <div className="OuterNerdletContainer"><strong>accountId not set!</strong> This application must have an accountId configured in order to store configuration settings. Please update the source code with your account Id and re-deploy.</div>
        } else {


        return <div className="OuterNerdletContainer">
        <Tabs defaultValue="tab-1">
          <TabsItem value="tab-1" label="Signals">
            {renderVal}
            <hr />
            <div className="configuratorPanel">
                    <Configurator  
                        schema={schema}                                // schema for the config form data
                        default={defaultConfig}                                    // optional prop to initialise storage if it is empty, this should be wired to the config data from this.state
                        dataChangeHandler={(data)=>{setConfig(data)}}        // callback function run when config changes

                        accountId={accountId}                                 // 1606862 demotron v2
                        storageCollectionId="SchemaConfig"             // the nerdstorage colelciton name to store config
                        documentId="config"                                 // the nerstorage document id prefix

                        buttonTitle="Manage Signal Groups"                         // Some customisation of the configurator UI
                        modalTitle="Manage Signal Groups"
                        modalHelp="Manage your signalgroups here."

                        uiSchema={{
                            "schemas": {
                              "items": {
                              "schema": {
                                "ui:widget": "textarea",
                                "ui:options": {
                                  rows: 10
                                }
                              }
                            }
                          }
                        }}
                    />
            </div>

            </TabsItem>
                  <TabsItem value="tab-2" label="Extractor">
                    {extractorTool()}
                  </TabsItem>

                </Tabs>
        </div>
      }
    
}
export default ConfiguratorSimpleNerdlet;