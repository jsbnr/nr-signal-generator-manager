# Signal Generator Manager

This NR1 application allows you to configure and model signals to be used by the [signal generator](https://github.com/jsbnr/nr-signal-generator) to simulate production-like signals for testing of alert conditions. Thiss allows you to model signals and configure and test alert strategies without having to rely on real world data. You can also speed up real world data, for instance you can model a days traffic pattern in a ashorter 10-60 minute test to test your alerts will trigger, vastly improving your confidence that alerts will trigger as expeceted.

![Screenshot](screenshot1.png)

## Installation
Install like any other NR1 app using the NR1 CLI with a configured default profile:

```
#install dependencies
npm install

#create uuid for your n1 profile
nr1 nerdpack:uuid -gf

# IMPORTANT STEP!
# Edit ./nerdlets/nr1-signal-generator-manager/index.js
# And add your account ID - this is the account you wish to store the configuration in!

#publish assets to New Relic
nr1 nerdpack:publish

#subscribe account to app:
nr1 subscription:set
```


## Setup
Signals can be grouped, you must create at least one group to get started. A group can contain many signals - every signal in a group will be processed by the generator:

### Create a signal group
Click "Manage Signal Groups"
Add a name and an ID. The ID becomes your "document ID" and must be simple chars no spaces.

### Create a Signal
You can cretae multiple signals in the group, click the + button to add one. Signal settigns are as follows:

- **Metrics URL:**  The URL for the generator to send the metrics to, usually  `https://metric-api.newrelic.com/metric/v1` for US data center, set to `https:/metric-api.eu.newrelic.com/metric/v1` if your account is in the EU data center.
- **Metric name:** The **name** of the metric that the geernator will report the values under. This will populate the `metricName` field in the `Metric` event type.
- **Dispacth frequency:** Used to control how often the generator will post updated metrics to the API. Note that no matter this setting the generator will still send metrics at the signal data point resolution, it just batches them into a single payload at this frequency. This is useful for simulating metric ingestion where metrics are batched, for instance like a 5 minute aws rate.
- **Dispatch latency:**  Allows you to simulate latency in the signal, ensuring there is a delay before metrics are sent for a given time bucket.


### Modelling the signal shape
Once the settings for the signal are configured you should model your signal by adding stages. Each stage will be "played" in turn by the generator. The stage model is illustrated in the top right chart, when live data is being received this will appear in the chart below.

### Create a stage
Stages can be manually configured or you can provide a data set model (from your own data or using the extractor to model historical data) to model the signal stage.

#### Manually configured stages
Manual stages take the following parameters:
- **Stage name:** The name for this stage. e.g. "Normal", "Spike 1", etc.
- **Duration in seconds:** How long this stage should run for.
- **Metrics per minute:** How many metric data points to generate per minute for this stage. A value of '6' would generate a metric every 10 seconds.
- **Low/High value:** The generated metric will be a randomly chosen float between these two values.
- **Signal loss %:** Allows you to simulate intermittent loss of signal (missing data points) for this stage. 100 is cpmplete loss, 0 is no loss. Useful for gap filling tests.

#### Data configured stages
Rather than manually specifying the stage shape and having metrics randomly generated you can instead supply a set of data points to deliver. The format of the data should be a JSON array with each data point indexed from timestamp zero, with each subsequent timetstamp the relative offset from the first. For example this data will generate the metric at 15 second intervals (the intervals do not need to be the same)

```
[{"timestamp":0,"value":40089},{"timestamp":15,"value":40884},{"timestamp":30,"value":41792},...]
```

The following parameters are available to configure:

- **Stage name:** The name for this stage. e.g. "Normal daily traffic", "Superbowl Ad", etc.
- **Resample rate:** Allows you to set a resample rate. A value of zero will play the data as modelled. Creating a sample rate with larger buckets that the data will cause all points in the bucket to be mean averaged to provide a value for that bucket. Creating a sample rate less than the modelled data where there are empty buckers will trigger interpolation where the points are synthesised where missing. This allows you to take a sparse data set (say from a 366 bucket timeseries query result) but simulate the data at a higher frequency.
- **Resample interpolation method:** The method of interpolation (see Pandas [documentation](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.interpolate.html) on that)
- **Reverse data:** This plays the model backwards in this stage.
- **Data:** The JSON data model.

#### Using the Data Extractor
The extractor tab allows you to write an NRQL timeseries query against any of your historical data and generate the data object for the data stage. This is great for quickly modelling a historical event and replaying it to see why your alerts didnt fire.

## Rendering alert incidents on the live data chart
You can display alerts configured against the data using by tagging the alert condition with a `signal` tag. The value for the tag to add to your alert condition is show under the chart. This allows you to see exactly how and when incidents get created in relation to the data being ingested. You might be surprised!

## Simulating the signals
This manager application does not generate the singal data! Instead you need to use the companion python app to read the configuration managed by this ap and generate the signal. You can find that here: [https://github.com/jsbnr/nr-signal-generator](https://github.com/jsbnr/nr-signal-generator)

To connect the gernator app to this configuration you will need the `Document ID` (which represents a signal group) and `Package UUID` found at the top of the application.