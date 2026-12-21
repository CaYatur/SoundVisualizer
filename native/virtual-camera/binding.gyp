{
  "targets": [
    {
      "target_name": "virtual_camera",
      "sources": ["addon.cpp"],
      "defines": ["NAPI_VERSION=9", "WIN32_LEAN_AND_MEAN", "NOMINMAX", "UNICODE", "_UNICODE"],
      "msvs_settings": {
        "VCCLCompilerTool": { "AdditionalOptions": ["/std:c++20", "/EHsc", "/permissive-", "/utf-8"] },
        "VCLinkerTool": { "AdditionalDependencies": ["d3d11.lib", "dxgi.lib", "advapi32.lib"] }
      }
    }
  ]
}
