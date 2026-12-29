{{- define "berry-workload.name" -}}
{{- default .Release.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{- define "berry-workload.selectorLabels" -}}
{{- if .Values.selectorLabels }}
{{- toYaml .Values.selectorLabels }}
{{- else }}
app.kubernetes.io/name: {{ include "berry-workload.name" . }}
{{- end }}
{{- end }}

{{- define "berry-workload.labels" -}}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version | replace "+" "_" }}
app.kubernetes.io/part-of: berry-platform
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{ include "berry-workload.selectorLabels" . }}
{{- end }}

